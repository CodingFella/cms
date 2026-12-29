// server/src/seed-scu.js
// Seeds the Santa Clara University site: the layout with its header and footer,
// an empty home page, and the pages in the main navigation.
//
// Replaces every page, layout and block in the local database, but keeps the
// users (unlike seed.js, which starts from an empty file).

import path from 'path';
import { fileURLToPath } from 'url';
import { initDatabase, run, transaction } from './db/index.js';
import { loadAllTypes } from './types/loader.js';
import { createEntry, updateEntry, approveEntry } from './models/entries.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');

const LIVE = 'https://www.scu.edu';

const link = (label, url) => ({ label, url });
const linkList = (links) =>
  `<ul>${links.map(([label, url]) => `<li><p><a href="${url}">${label}</a></p></li>`).join('')}</ul>`;

// Pages that exist here are linked by path, everything else on the live site.
const HEADER = {
  mainLinks: [
    link('About', '/about'),
    link('Academics', '/academics'),
    link('Admission', '/admission'),
    link('Athletics', '/athletics'),
    link('Campus Life', '/campus-life'),
    link('Giving', '/giving'),
    link('Global', '/global'),
    link('News', 'https://news.scu.edu'),
    link('Events', 'https://events.scu.edu/'),
  ],
  utilityLinks: [
    link('Students', `${LIVE}/students/`),
    link('Faculty & Staff', `${LIVE}/faculty-and-staff/`),
    link('Families', `${LIVE}/families/`),
    link('Alumni', `${LIVE}/alumni/`),
    link('Visitors', `${LIVE}/visitors/`),
    { ...link('Offices & Services', `${LIVE}/services/`), highlight: true },
    {
      ...link('Schools & Centers', `${LIVE}/schools-and-centers/`),
      highlight: true,
    },
  ],
  searchUrl: `${LIVE}/search/`,
};

const FOOTER = {
  heading: 'Santa Clara University',
  address:
    '<p>500 El Camino Real<br>Santa Clara, CA 95053<br>(408) 554-4000</p>' +
    linkList([
      ['Maps &amp; Directions', `${LIVE}/map/`],
      ['Contact Us', `${LIVE}/phonebook`],
    ]),
  columns: [
    {
      heading: 'Resources',
      links: linkList([
        ['Emergency Info', `${LIVE}/emergency/`],
        ['Title IX', `${LIVE}/title-ix/`],
        ['Disclosures', `${LIVE}/aboutscu/disclosures/`],
        ['Login', `${LIVE}/login`],
      ]),
    },
    {
      heading: 'Our Campus',
      links: linkList([
        [
          'Our Jesuit Mission',
          `${LIVE}/mission-and-ministry/jesuit-catholic-tradition/`,
        ],
        ['Careers', `${LIVE}/hr/careers/`],
        ['Event Calendar', 'https://events.scu.edu/'],
        ['News', 'https://news.scu.edu/'],
      ]),
    },
  ],
  socialLinks: [
    {
      platform: 'facebook',
      url: 'https://www.facebook.com/SantaClaraUniversity',
    },
    { platform: 'x', url: 'https://twitter.com/SantaClaraUniv' },
    {
      platform: 'linkedin',
      url: 'https://www.linkedin.com/edu/santa-clara-university-17914',
    },
    {
      platform: 'youtube',
      url: 'https://www.youtube.com/channel/UCsii-lMGVZ5tL3lj2No6i7A?sub_confirmation=1',
    },
    {
      platform: 'instagram',
      url: 'https://instagram.com/santaclarauniversity/',
    },
    { platform: 'tiktok', url: 'https://www.tiktok.com/@santaclarauniv' },
  ],
  policyLinks: [
    link('Accessibility', `${LIVE}/accessibility`),
    link('Terms of Use', `${LIVE}/terms-and-conditions-of-use/`),
    link('Privacy', `${LIVE}/website-privacy-statement/`),
  ],
  copyright: 'Santa Clara University',
};

// Title, heading and opening text of each page, from the live site.
const PAGES = [
  {
    title: 'About',
    headline: 'About Santa Clara',
    subhead:
      'Located in the heart of Silicon Valley, Santa Clara University blends high-tech innovation with a social consciousness grounded in the Jesuit educational tradition.',
    body:
      '<p>We are committed to leaving the world a better place. We pursue new technology, encourage creativity, engage with our communities, and share an entrepreneurial mindset. Our goal is to help shape the next generation of leaders and global thinkers.</p>' +
      '<p>Santa Clara’s undergraduate, graduate programs and online programs span areas ranging from psychology to sustainable-energy engineering and from theatre arts to business analytics.</p>',
  },
  {
    title: 'Academics',
    headline: 'Academics',
    subhead:
      'Every student at SCU has the potential to do something extraordinary.',
    body:
      '<p>A Santa Clara education gives you more than a degree—it transforms the way you see the world and your place in it. Grounded in ethics and social justice, it empowers you to help find solutions to global problems and effect change in your own community.</p>' +
      `<p>We offer more than <a href="${LIVE}/academics/undergraduate-programs/">50 majors, minors</a>, and special programs for law, medicine, and teaching. Our <a href="${LIVE}/academics/graduate-programs/">graduate programs</a> span business, engineering, education, counseling psychology, law, theology, pastoral ministries, and healthcare.</p>`,
  },
  {
    title: 'Admission',
    headline: 'Come Build a Brighter Future Here',
    subhead:
      "At Santa Clara University, you'll find people who want to make the world a better place.",
    body:
      "<p>Combining experiential learning and a nationally recognized teacher-scholar model, Santa Clara's whole-person education helps tomorrow's leaders find not just their vision, but their voice and values.</p>" +
      "<p>Santa Clara's interdisciplinary approach creates the opportunity for innovation while our distinctive mission imbues ethics into fields such as business, technology, health care, and beyond.</p>",
  },
  {
    title: 'Athletics',
    headline: 'Athletics',
    subhead: 'Find your favorite team at Santa Clara University',
    body:
      '<p>We’re home to champions at the highest levels, competitors who participate for the love of the game, and everything in between. Our NCAA Division I student-athletes have the backing of elite coaching and training staffs, faculty, and fellow students.</p>' +
      "<p>Santa Clara's Division I teams have a history of excellence in the West Coast Conference and on the national stage. Our student-athletes have gone on to become All-Americans, Olympians, and World Cup champions.</p>",
  },
  {
    title: 'Campus Life',
    headline: 'Campus Life',
    subhead:
      'Santa Clara offers hundreds of opportunities to pursue your interests and encounter new perspectives.',
    body: `<p>Whether you are a <a href="/athletics">Division I athlete</a> or a <a href="${LIVE}/campus-life/recreation/">Frisbee enthusiast</a>, an urban farmer or a singer, or an idealist who wants to change the world, you’ll find your place at SCU.</p>`,
  },
  {
    title: 'Giving',
    headline: 'Giving to Santa Clara',
    body: '<p>Grounded in our commitment to the Jesuit, Catholic tradition and service to others, Santa Clara University has an extraordinary impact on its surrounding communities and across the globe. Your gifts in support of any area of the student experience help us form leaders who go on to build a more humane, just, and sustainable world.</p>',
  },
  {
    title: 'Global',
    headline: 'Global Engagement',
    subhead: 'Our world is global; you should be too.',
    body: '<p>At Santa Clara University, students, faculty, and staff engage in global programs and initiatives around the world.</p>',
  },
];

const row = (block) => ({ row: [{ blockId: block.id, span: 12 }] });

const clearContent = transaction(() => {
  // Entries and revisions point at each other; check once both are gone.
  run('PRAGMA defer_foreign_keys = ON');
  run('DELETE FROM user_scopes');
  run('DELETE FROM revisions');
  run('DELETE FROM entries');
});

function createLayout() {
  const fields = { name: 'Main', isDefault: true, composition: [] };
  const layout = createEntry({ contentType: 'layout', fields });
  const header = createEntry({
    contentType: 'site-header',
    fields: HEADER,
    parentId: layout.id,
  });
  const footer = createEntry({
    contentType: 'site-footer',
    fields: FOOTER,
    parentId: layout.id,
  });

  updateEntry(layout.id, {
    fields: { ...fields, composition: [row(header), row(footer)] },
  });
  approveEntry(layout.id);
  return layout;
}

function createPage(layout, { title, headline, subhead, body }) {
  const fields = { title, layout: layout.id };
  const page = createEntry({ contentType: 'page', fields });
  const hero = createEntry({
    contentType: 'hero',
    fields: { headline: { text: headline, level: 'h1' }, subhead },
    parentId: page.id,
  });
  const text = createEntry({
    contentType: 'rich-text-section',
    fields: { body, maxWidth: 'narrow' },
    parentId: page.id,
  });

  updateEntry(page.id, { fields: { ...fields, body: [row(hero), row(text)] } });
  approveEntry(page.id);
  return page;
}

async function seed() {
  initDatabase(path.join(PROJECT_ROOT, 'data', 'cms.db'));
  await loadAllTypes(path.join(PROJECT_ROOT, 'content-types'));

  // All or nothing: a failed seed leaves the old content in place.
  const paths = transaction(() => {
    clearContent();
    const layout = createLayout();
    // The page slugged "home" is served at /. Its sections come later.
    const home = createEntry({
      contentType: 'page',
      fields: { title: 'Home', layout: layout.id, body: [] },
    });
    approveEntry(home.id);
    return ['/', ...PAGES.map((page) => createPage(layout, page).path)];
  })();

  for (const p of paths) console.log(`→ http://localhost:3000${p}`);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
