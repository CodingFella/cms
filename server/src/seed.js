// server/src/seed.js
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { initDatabase } from './db/index.js';
import { loadAllTypes } from './types/loader.js';
import { registerHelpers } from './pipeline/helpers.js';
import { getMediaDir } from './media/storage.js';
import { createEntry, updateEntry, approveEntry } from './models/entries.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');
const DB_PATH = path.join(PROJECT_ROOT, 'data', 'cms.db');

async function seed() {
  // Reset DB every run — including WAL sidecars, or the fresh DB
  // fails with SQLITE_IOERR_SHORT_READ against the stale WAL
  for (const f of [DB_PATH, `${DB_PATH}-wal`, `${DB_PATH}-shm`]) {
    if (fs.existsSync(f)) fs.unlinkSync(f);
  }
  // The media library is in the database, so without it the files are unreachable
  fs.rmSync(getMediaDir(), { recursive: true, force: true });
  initDatabase(DB_PATH);
  registerHelpers();
  await loadAllTypes(path.join(PROJECT_ROOT, 'content-types'));

  // =========================================================================
  // Step 1: Create layout (header + footer parented to it)
  // =========================================================================
  // Create the layout first so its blocks can reference it as parent.
  const layout = createEntry({
    contentType: 'layout',
    fields: { name: 'Main', isDefault: true, composition: [] },
  });

  const header = createEntry({
    contentType: 'hero',
    fields: {
      headline: { text: 'My CMS', level: 'h1' },
      subhead: 'Built from scratch',
    },
    parentId: layout.id,
  });
  const footer = createEntry({
    contentType: 'hero',
    fields: {
      headline: { text: '© 2026 My CMS', level: 'h2' },
    },
    parentId: layout.id,
  });

  // Now fill in the layout composition referencing those blocks
  updateEntry(layout.id, {
    fields: {
      name: 'Main',
      isDefault: true,
      composition: [
        { row: [{ blockId: header.id, span: 12 }] },
        { row: [{ blockId: footer.id, span: 12 }] },
      ],
    },
  });
  console.log('✓ Step 1: Layout created:', layout.id);

  // =========================================================================
  // Step 2: Approve layout and its blocks
  // =========================================================================
  approveEntry(header.id);
  approveEntry(footer.id);
  approveEntry(layout.id);
  console.log('✓ Step 2: Layout and blocks approved');

  // =========================================================================
  // Step 3: Home page — served at / (the page slugged "home" is the site root)
  // =========================================================================
  const homePage = createEntry({
    contentType: 'page',
    fields: { title: 'Home', layout: layout.id },
  });

  const homeHero = createEntry({
    contentType: 'hero',
    fields: {
      headline: { text: 'Welcome to My CMS', level: 'h1' },
      subhead: 'Build pages from blocks, approve them, and publish',
      buttonText: 'About Us',
      buttonUrl: '/about',
    },
    parentId: homePage.id,
  });
  const homeIntro = createEntry({
    contentType: 'rich-text-section',
    fields: {
      body: '<p>This site is powered by a homegrown, AI-first headless CMS. Pages are composed from reusable blocks in a 12-column grid, drafts go through an approval workflow, and only approved revisions are rendered here.</p>',
      maxWidth: 'narrow',
    },
    parentId: homePage.id,
  });
  const homeCta = createEntry({
    contentType: 'cta-band',
    fields: {
      headline: 'Want to know who builds this?',
      subhead: 'The people behind the project.',
      buttonText: 'Meet the team',
      buttonUrl: '/about/team',
      background: 'brand',
    },
    parentId: homePage.id,
  });

  updateEntry(homePage.id, {
    fields: {
      title: 'Home',
      layout: layout.id,
      body: [
        { row: [{ blockId: homeHero.id, span: 12 }] },
        { row: [{ blockId: homeIntro.id, span: 12 }] },
        { row: [{ blockId: homeCta.id, span: 12 }] },
      ],
    },
  });
  approveEntry(homePage.id);
  console.log('✓ Step 3: Home page created + approved, served at /');

  // =========================================================================
  // Step 4: Create the About page, then its blocks, then wire the body
  // =========================================================================
  // Page first so blocks can be parented to it.
  const aboutPage = createEntry({
    contentType: 'page',
    fields: { title: 'About', layout: layout.id },
  });

  const hero = createEntry({
    contentType: 'hero',
    fields: {
      headline: { text: 'About Us', level: 'h1' },
      subhead: 'Learn more about our mission',
      buttonText: 'Get Started',
      buttonUrl: '/contact',
    },
    parentId: aboutPage.id,
  });
  const accordion = createEntry({
    contentType: 'accordion',
    fields: {
      allowMultipleOpen: false,
      items: [
        {
          heading: { text: 'What is this CMS?', level: 'h2' },
          body: '<p>A headless CMS built from scratch.</p>',
          openByDefault: true,
        },
        {
          heading: { text: 'What stack does it use?', level: 'h2' },
          body: '<p>Node, Express, SQLite, Handlebars, and Lit Web Components.</p>',
          openByDefault: false,
        },
        {
          heading: { text: 'Is it open source?', level: 'h2' },
          body: '<p>Not yet, but maybe someday.</p>',
          openByDefault: true,
        },
      ],
    },
    parentId: aboutPage.id,
  });

  // The sidebar: the pages below About show it too
  const aboutLinks = createEntry({
    contentType: 'sidebar',
    fields: {
      title: 'About',
      titleUrl: '/about',
      links: [
        { label: 'Team', url: '/about/team' },
        { label: 'Contact', url: '/about/contact' },
      ],
    },
    parentId: aboutPage.id,
  });
  const aboutHours = createEntry({
    contentType: 'side-card',
    fields: {
      title: 'Office hours',
      body: '<p><strong>Monday to Friday</strong> 9 a.m. to 5 p.m.</p>',
      footer: 'Closed on public holidays.',
    },
    parentId: aboutPage.id,
  });

  updateEntry(aboutPage.id, {
    fields: {
      title: 'About',
      layout: layout.id,
      body: [
        { row: [{ blockId: hero.id, span: 12 }] },
        { row: [{ blockId: accordion.id, span: 12 }] },
      ],
      hasSidebar: true,
      sidebar: [
        { row: [{ blockId: aboutLinks.id, span: 12 }] },
        { row: [{ blockId: aboutHours.id, span: 12 }] },
      ],
    },
  });
  console.log('✓ Step 4: About page created, path:', aboutPage.path);

  // =========================================================================
  // Step 5: Approve page — cascades to its pending blocks, sidebar included
  // =========================================================================
  approveEntry(aboutPage.id);
  console.log('✓ Step 5: About page approved (cascaded to blocks)');

  // =========================================================================
  // Step 6: Team child page — same pattern
  // =========================================================================
  const teamPage = createEntry({
    contentType: 'page',
    fields: { title: 'Team', parent: aboutPage.id, layout: layout.id },
  });

  const teamHero = createEntry({
    contentType: 'hero',
    fields: {
      headline: { text: 'Our Team', level: 'h1' },
      subhead: 'The people behind the project',
    },
    parentId: teamPage.id,
  });

  updateEntry(teamPage.id, {
    fields: {
      title: 'Team',
      parent: aboutPage.id,
      layout: layout.id,
      body: [{ row: [{ blockId: teamHero.id, span: 12 }] }],
    },
  });
  approveEntry(teamPage.id);
  console.log('✓ Step 6: Team page created + approved, path:', teamPage.path);

  console.log('→ Visit http://localhost:3000/');
  console.log('→ Visit http://localhost:3000/about');
  console.log('→ Visit http://localhost:3000/about/team');

  // =========================================================================
  // Step 7: Seed page tree for Miller columns
  // =========================================================================
  const servicesPage = createEntry({
    contentType: 'page',
    fields: { title: 'Services' },
  });
  const portfolioPage = createEntry({
    contentType: 'page',
    fields: { title: 'Portfolio' },
  });
  const shopPage = createEntry({
    contentType: 'page',
    fields: { title: 'Shop' },
  });

  const contactPage = createEntry({
    contentType: 'page',
    fields: { title: 'Contact', parent: aboutPage.id },
  });
  const companyPage = createEntry({
    contentType: 'page',
    fields: { title: 'Company', parent: aboutPage.id },
  });

  createEntry({
    contentType: 'page',
    fields: { title: 'Leadership', parent: companyPage.id },
  });
  createEntry({
    contentType: 'page',
    fields: { title: 'Careers', parent: companyPage.id },
  });

  createEntry({
    contentType: 'page',
    fields: { title: 'Web Design', parent: servicesPage.id },
  });
  createEntry({
    contentType: 'page',
    fields: { title: 'Consulting', parent: servicesPage.id },
  });

  createEntry({
    contentType: 'page',
    fields: { title: 'Case Studies', parent: portfolioPage.id },
  });
  createEntry({
    contentType: 'page',
    fields: { title: 'Gallery', parent: portfolioPage.id },
  });

  approveEntry(servicesPage.id);
  approveEntry(contactPage.id);

  console.log('✓ Step 7: Page tree seeded for Miller columns');
  console.log('\n--- Seed complete ---');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
