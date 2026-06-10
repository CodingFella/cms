// server/src/seed.js
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { initDatabase } from './db/index.js';
import { loadAllTypes } from './types/loader.js';
import { registerHelpers } from './pipeline/helpers.js';
import { createEntry, approveEntry } from './models/entries.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');
const DB_PATH = path.join(PROJECT_ROOT, 'data', 'cms.db');

async function seed() {
  // Reset DB every run
  if (fs.existsSync(DB_PATH)) fs.unlinkSync(DB_PATH);
  initDatabase(DB_PATH);
  registerHelpers();
  await loadAllTypes(path.join(PROJECT_ROOT, 'content-types'));

  // =========================================================================
  // Step 1: Create header and footer blocks
  // =========================================================================
  const header = createEntry({
    contentType: 'hero',
    fields: { headline: 'My CMS', subhead: 'Built from scratch' },
  });
  const footer = createEntry({
    contentType: 'hero',
    fields: { headline: '© 2026 My CMS' },
  });
  console.log('✓ Step 1: Header and footer blocks created');

  // =========================================================================
  // Step 2: Create layout
  // =========================================================================
  const layout = createEntry({
    contentType: 'layout',
    fields: {
      name: 'Main',
      isDefault: true,
      composition: [
        {
          row: [
            { blockId: header.id, span: 6 },
            { blockId: footer.id, span: 6 },
          ],
        },
        { row: [{ blockId: footer.id, span: 12 }] },
      ],
    },
  });
  console.log('✓ Step 2: Layout created:', layout.id);

  // =========================================================================
  // Step 3: Approve layout and its blocks
  // =========================================================================
  approveEntry(header.id);
  approveEntry(footer.id);
  approveEntry(layout.id);
  console.log('✓ Step 3: Layout and blocks approved');

  // =========================================================================
  // Step 4: Create hero and accordion blocks
  // =========================================================================
  const hero = createEntry({
    contentType: 'hero',
    fields: {
      headline: 'About Us',
      subhead: 'Learn more about our mission',
      buttonText: 'Get Started',
      buttonUrl: '/contact',
    },
  });
  const accordion = createEntry({
    contentType: 'accordion',
    fields: {
      title: 'FAQ',
      allowMultipleOpen: false,
      items: [
        {
          heading: 'What is this CMS?',
          body: '<p>A headless CMS built from scratch.</p>',
          openByDefault: true,
        },
        {
          heading: 'What stack does it use?',
          body: '<p>Node, Express, SQLite, Handlebars, and Lit Web Components.</p>',
          openByDefault: false,
        },
        {
          heading: 'Is it open source?',
          body: '<p>Not yet, but maybe someday.</p>',
          openByDefault: true,
        },
      ],
    },
  });
  console.log('✓ Step 4: Hero and accordion blocks created');

  // =========================================================================
  // Step 5: Create the About page
  // =========================================================================
  const aboutPage = createEntry({
    contentType: 'page',
    fields: {
      title: 'About',
      body: [
        { row: [{ blockId: hero.id, span: 12 }] },
        { row: [{ blockId: accordion.id, span: 12 }] },
      ],
    },
  });
  console.log('✓ Step 5: About page created, path:', aboutPage.path);

  // =========================================================================
  // Step 6: Approve page and its blocks
  // =========================================================================
  approveEntry(hero.id);
  approveEntry(accordion.id);
  approveEntry(aboutPage.id);
  console.log('✓ Step 6: About page and blocks approved');

  // =========================================================================
  // Step 7: Visit GET /about → full HTML
  // =========================================================================
  console.log('→ Visit http://localhost:3000/about');

  // =========================================================================
  // Step 8: Create child page
  // =========================================================================
  const teamHero = createEntry({
    contentType: 'hero',
    fields: { headline: 'Our Team', subhead: 'The people behind the project' },
  });
  const teamPage = createEntry({
    contentType: 'page',
    fields: {
      title: 'Team',
      parent: aboutPage.id,
      body: [{ row: [{ blockId: teamHero.id, span: 12 }] }],
    },
  });
  console.log('✓ Step 8: Team page created, path:', teamPage.path);

  // =========================================================================
  // Step 9: Approve child page
  // =========================================================================
  approveEntry(teamHero.id);
  approveEntry(teamPage.id);
  console.log('✓ Step 9: Team page approved');

  // =========================================================================
  // Step 10: Visit all URLs
  // =========================================================================
  console.log('→ Visit http://localhost:3000/about');
  console.log('→ Visit http://localhost:3000/about/team');
  console.log('→ Visit http://localhost:3000/api/pages');

  // =========================================================================
  // Step 11: Seed page tree for Miller columns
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

  // About children (Team already exists above)
  const contactPage = createEntry({
    contentType: 'page',
    fields: { title: 'Contact', parent: aboutPage.id },
  });
  const companyPage = createEntry({
    contentType: 'page',
    fields: { title: 'Company', parent: aboutPage.id },
  });

  // Company grandchildren (tests 3rd level / breadcrumb collapse)
  createEntry({
    contentType: 'page',
    fields: { title: 'Leadership', parent: companyPage.id },
  });
  createEntry({
    contentType: 'page',
    fields: { title: 'Careers', parent: companyPage.id },
  });

  // Services children
  createEntry({
    contentType: 'page',
    fields: { title: 'Web Design', parent: servicesPage.id },
  });
  createEntry({
    contentType: 'page',
    fields: { title: 'Consulting', parent: servicesPage.id },
  });

  // Portfolio children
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

  console.log('✓ Step 11: Page tree seeded for Miller columns');
  
  console.log('\n--- Seed complete ---');
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
