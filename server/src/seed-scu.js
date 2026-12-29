// server/src/seed-scu.js
// Seeds the Santa Clara University site: the layout with its header and footer,
// an empty home page, and the pages linked from the header.
//
// Replaces every page, layout and block in the local database, but keeps the
// users (unlike seed.js, which starts from an empty file).

import path from 'path';
import { fileURLToPath } from 'url';
import { initDatabase, run, transaction } from './db/index.js';
import { loadAllTypes } from './types/loader.js';
import { createMedia, listMedia, updateMediaAlt } from './models/media.js';
import { createEntry, updateEntry, approveEntry } from './models/entries.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');

const LIVE = 'https://www.scu.edu';

const link = (label, url) => ({ label, url });
const linkList = (links) =>
  `<ul>${links.map(([label, url]) => `<li><p><a href="${url}">${label}</a></p></li>`).join('')}</ul>`;

const card = (text, url, body, photo) => ({
  heading: { text, level: 'h2' },
  url,
  text: `<p>${body}</p>`,
  ...(photo && { photo }),
});
const section = (text, body) => ({ heading: { text, level: 'h3' }, body });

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
    link('Students', '/students'),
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

// Each page, from the live site. `blocks` is for pages with more than an opening text.
const PAGES = [
  {
    title: 'About',
    headline: 'About Santa Clara',
    photo: {
      url: `${LIVE}/media/institutional-pages/about-scu/lg-1609-mission2.jpg`,
      alt: 'Students walking past palm trees toward the Mission Church',
      caption:
        '<p><strong>Campus with a mission:</strong> Founded in 1851, Santa Clara University has had an enduring lineage and legacy in the Bay Area.</p>',
    },
    intro:
      'Located in the heart of Silicon Valley, Santa Clara University blends high-tech innovation with a social consciousness grounded in the Jesuit educational tradition.',
    body:
      '<p>We are committed to leaving the world a better place. We pursue new technology, encourage creativity, engage with our communities, and share an entrepreneurial mindset. Our goal is to help shape the next generation of leaders and global thinkers.</p>' +
      '<p>Santa Clara’s undergraduate, graduate programs and online programs span areas ranging from psychology to sustainable-energy engineering and from theatre arts to business analytics.</p>',
    sidebar: [
      ['sidebar', {
        title: 'About',
        titleUrl: '/about',
        links: [
          link('At a Glance', `${LIVE}/aboutscu/at-a-glance/`),
          link('Our Campus', `${LIVE}/aboutscu/our-campus/`),
          link('Jesuit Catholic Tradition', `${LIVE}/aboutscu/jesuit-catholic-tradition/`),
          link('Community Outreach', `${LIVE}/aboutscu/outreach/`),
          link('Inclusive Excellence', `${LIVE}/inclusive-excellence-division/`),
          link('Leadership', `${LIVE}/aboutscu/leadership/`),
          link('Mission, Vision, Values', `${LIVE}/aboutscu/mission-vision-values/`),
          link('History', `${LIVE}/aboutscu/history/`),
          link('Disclosures', `${LIVE}/aboutscu/disclosures/`),
        ],
        relatedLinks: [
          link('Strategic Plan', `${LIVE}/strategicplan/`),
          link('Majors & Minors', `${LIVE}/academics/undergraduate-programs/`),
          link('Graduate Degrees', `${LIVE}/academics/graduate-programs/`),
          link('Rankings & Recognition', `${LIVE}/admission/choosing-scu/rankings--accolades/`),
          link('Graduate Outcomes', `${LIVE}/admission/choosing-scu/graduate-outcomes/`),
        ],
      }],
    ],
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
  {
    title: 'Students',
    headline: 'Students',
    photo: {
      url: `${LIVE}/media/institutional-pages/admission/images/Orientation-49-web.jpg`,
      alt: 'Students sitting in a circle outside during orientation',
      focus: 'bottom',
    },
    blocks: [
      ['cards', {
        columns: '3',
        items: [
          card('MySCU Portal', `${LIVE}/login/`, 'Access your email, Workday, Google Apps, library account, and more.'),
          card('Camino', 'https://camino.scu.edu/', 'Find your assignments, syllabi, and other course related info.'),
          card('Course Availability', 'https://www.myworkday.com/wday/authgwy/scu/login.htmld', 'Find available seats remaining for scheduled classes.'),
        ],
      }],
      ['buttons', {
        items: [
          link('Pay Tuition and Fees', `${LIVE}/finance/bursar/`),
          link('Job Prep Toolkit', `${LIVE}/careercenter/toolkit/`),
          link('One Stop', `${LIVE}/onestop/`),
          link('Scholarships and Grants', `${LIVE}/financialaid/types-of-aid/scholarships-and-grants/`),
          link('Group Study Rooms', `${LIVE}/is/lctcl/group-study-rooms/`),
          link('Speech and Expression', `${LIVE}/speech-and-expression/`),
          link('ADA/504 Resources', `${LIVE}/ada-504/students/`),
        ],
      }],
      ['cards', {
        columns: '2',
        items: [
          card('Undergraduate Programs', `${LIVE}/academics/undergraduate-programs/`, 'Find programs, undergraduate research opportunities, and degrees.', {
            url: `${LIVE}/media/portals/students/AcademicsCard-360x240.jpg`,
            alt: 'Two students talking under a garden arbor',
          }),
          card('Explore Nearby Locations', `${LIVE}/aboutscu/our-campus/nearby/`, 'The Bay Area is filled with things to see and do!', {
            url: `${LIVE}/media/portals/students/LocationCard-360x240.jpg`,
            alt: 'A guide showing a group an outdoor sign about elephant seals',
          }),
          card('Student Organizations', `${LIVE}/csi/organizations/`, 'There are a wide variety of ways to get involved on campus.', {
            url: `${LIVE}/media/portals/students/ClubsCard-360x240.jpg`,
            alt: 'A student taking a photo of a large group',
          }),
          card('Career Center', `${LIVE}/careercenter/`, 'Take advantage of our resources to help you prepare for your post-graduation life.', {
            url: `${LIVE}/media/portals/students/LifeAfterSCU-360x240.jpg`,
            alt: 'A student talking to a recruiter at a career fair',
          }),
        ],
      }],
      ['rich-text-section', {
        body:
          '<h2>Academic Resources</h2>' +
          `<p>If you’re looking for academic help and/or support, there are a number of resources available across campus. If you can’t find what you’re looking for, contact the <a href="${LIVE}/drahmann/">Drahmann Center</a> for assistance.</p>`,
      }],
      ['cards', {
        columns: '3',
        items: [
          card('Drahmann Center', `${LIVE}/drahmann/`, 'Core advising, advising for undeclared students, tutoring, and workshops.'),
          card('Hub Writing Center', `${LIVE}/provost/writingcenter/`, 'Get help brainstorming, developing, or revising a written or public speaking project.'),
          card('Math Learning Center', `${LIVE}/cas/mathematics-learning-center/`, 'Join a study group, get individual tutoring, or attend special sessions.'),
          card('Tau Beta Pi Tutoring', `${LIVE}/engineering/undergraduate/student-support/tau-beta-pi-tutoring/`, 'Peer tutoring for engineering students in math, physics, and other subjects.'),
          card('Peer Educator Program', `${LIVE}/provost/peer-educator/`, 'Collaborate with faculty to help administer classes.'),
          card('Ask-A-Librarian', 'https://askalibrarian.scu.edu/', 'Get 24/7 help with topic development; finding, using, and citing sources; and more.'),
        ].map((item) => ({ ...item, heading: { ...item.heading, level: 'h3' } })),
      }],
      ['accordion', {
        allowMultipleOpen: true,
        items: [
          section('Academic Planning', linkList([
            ['Academic Bulletins', `${LIVE}/bulletin/`],
            ['Academic Calendars', `${LIVE}/registrar/ugrd-academic-calendar/`],
            ['Commencement', `${LIVE}/commencement/`],
            ['Student Handbook', `${LIVE}/osl/student-conduct/`],
            ['Core Curriculum', `${LIVE}/provost/core/`],
            ['Course Evaluations', 'http://evaluations.scu.edu/'],
            ['Enrollment Services', `${LIVE}/onestop/`],
            ['Registrar', `${LIVE}/registrar/`],
            ['Summer Program', `${LIVE}/summer/`],
            ['Undergraduate Exam Schedule', `${LIVE}/registrar/undergraduate-final-exams-schedule/`],
          ])),
          section('Academic and Career Counseling', linkList([
            ['Career Center', `${LIVE}/careercenter/`],
            ['Drahmann Advising Center', `${LIVE}/drahmann/`],
            ['Honors Program', `${LIVE}/honors/`],
            ['Study Abroad', `${LIVE}/globalengagement/global-learning/`],
            ['Internships', `${LIVE}/academics/undergraduate-programs/internships/`],
            ['Graduate Business Career Management', `${LIVE}/business/career-management/`],
            ['Law Career Services', 'http://law.scu.edu/careers/'],
            ['Personal &amp; Professional Development Labs', `${LIVE}/careercenter/about/labs/`],
            ['International Student Services', `${LIVE}/globalengagement/international-students/`],
            ['Office of Fellowships', `${LIVE}/fellowships/`],
          ])),
          section('Student Life and Organizations', linkList([
            ['Clubs &amp; Organizations', `${LIVE}/csi/`],
            ['Athletics Department', 'http://santaclarabroncos.com/landing/index'],
            ['Pat Malley Fitness and Recreation Center', `${LIVE}/recreation/`],
            ['Benson Memorial Center', `${LIVE}/benson/`],
            ['Bronco Corner Bookstore', `${LIVE}/auxiliary-services/bookstore/`],
            ['Center for Student Involvement', `${LIVE}/csi/`],
            ['Dining Services', `${LIVE}/auxiliary-services/dining-services/`],
            ['Housing and Residence Life Office', `${LIVE}/living/`],
            ['University Library', `${LIVE}/library/`],
            ['Student Life', `${LIVE}/dso/`],
          ])),
          section('Health and Spirituality', linkList([
            ['Student Health, Counseling, and Well-Being', `${LIVE}/bewell/`],
            ['Counseling and Psychological Services', `${LIVE}/bewell/caps/`],
            ['Campus Recreation', `${LIVE}/recreation/`],
            ['Pat Malley Fitness and Recreation Center', `${LIVE}/recreation/facilities/malley/`],
            ['Peer Health Education Program', `${LIVE}/wellness/health-education/peer-health-educators-phe/`],
            ['Wellness Center', `${LIVE}/wellness/`],
            ['Campus Ministry', `${LIVE}/csf/`],
          ])),
          section('Technology and Support', linkList([
            ['Academic Technology', `${LIVE}/is/academic-technology/`],
            ['Campus Cable TV', `${LIVE}/technology/campus-cable-tv/`],
            ['eCampus', `${LIVE}/login/`],
            ['Engineering Computing Center', `${LIVE}/engineering/labs--research/labs/engineering-computing-center/`],
            ['Library Room Reservations', `${LIVE}/is/lctcl/group-study-rooms/`],
            ['Student Technology Guide', `${LIVE}/technology/tech-guide---students/`],
            ['Technology at SCU', `${LIVE}/technology/`],
            ['Technology Training', `${LIVE}/training/`],
          ])),
          section('Finances', linkList([
            ['ACCESS Card Office', `${LIVE}/access/`],
            ['Bursar’s Office', `${LIVE}/finance/bursar/`],
            ['Financial Aid Office', `${LIVE}/financialaid/`],
            ['QuikPay', 'https://commerce.cashnet.com/cashnetg/selfserve/ebilllogin.aspx?client=SCU_PROD'],
          ])),
          section('Emergency Plans and Procedures', linkList([
            ['Emergency Plans', `${LIVE}/emergency/`],
            ['Campus Safety', `${LIVE}/campus-safety/`],
            ['Environment Health and Safety', `${LIVE}/university-operations/ehs/`],
          ])),
        ],
      }],
      ['cards', {
        columns: '2',
        items: [
          card(
            'Crisis Services',
            `${LIVE}/bewell/caps/crisis/`,
            `If you are experiencing a personal crisis, the <a href="${LIVE}/bewell/caps/">Counseling and Psychological Services</a> has hourly crisis appointments available.`,
          ),
        ],
      }],
    ],
    sidebar: [
      ['side-card', {
        body:
          '<h3><a href="http://www.ulifeline.org/">ULifeline</a></h3>' +
          '<p>Call <a href="tel:18002738255">1-800-273-TALK (8255)</a>, Text Start to 741-741 to chat with a Crisis Counselor 24/7 about you or someone you are concerned about.</p>',
      }],
      ['side-card', {
        title: 'Hours',
        body:
          `<h3><a href="${LIVE}/recreation/facilities/hours/">Malley Recreation Center</a></h3>` +
          '<p><strong>Monday – Thursday</strong> 6:30 a.m. - Midnight</p>' +
          '<p><strong>Friday</strong> 6:30 a.m. - 9 p.m.</p>' +
          '<p><strong>Saturday</strong> 10 a.m. - 9 p.m.</p>' +
          '<p><strong>Sunday</strong> 10 a.m. - Midnight</p>' +
          `<h3><a href="${LIVE}/bewell/">Student Health, Counseling, and Well-Being</a></h3>` +
          '<p><strong>Monday – Friday</strong> 8:30 a.m. - 5 p.m.</p>' +
          '<p><strong>Crisis Hours</strong> 9:30 a.m. - 4 p.m.</p>' +
          `<h3><a href="${LIVE}/library/hours/">Library (standard hours)</a></h3>` +
          '<p><strong>Monday – Thursday</strong> 8 a.m. - midnight</p>' +
          '<p><strong>Friday</strong> 8 a.m. - 10 p.m.</p>' +
          '<p><strong>Saturday</strong> 10 a.m. - 10 p.m.</p>' +
          '<p><strong>Sunday</strong> 10 a.m. - midnight</p>' +
          `<p>Library hours change during exam periods and breaks. See the <a href="${LIVE}/library/hours/">Library Hours</a> page for details.</p>` +
          '<h3><a href="http://scudining.cafebonappetit.com/">Dining</a></h3>' +
          '<p>See our <a href="http://scudining.cafebonappetit.com/#panel-cafe-hours">dining services</a> site for hours at all locations. Sign up for <a href="http://scudining.cafebonappetit.com/#panel-subscribe-to-menu-mail">Menu Mail</a> if you want today’s menu delivered via email each day.</p>',
        footer: 'For full schedules, go to the individual sites.',
      }],
    ],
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

/**
 * The library's copy of a photo on the live site, fetched the first time. The
 * photos aren't in git, because this repo is public. Without a connection the
 * page is made without its photo.
 * @returns {Promise<string|undefined>} The image's ID
 */
async function photoId({ url, alt }) {
  const filename = path.basename(url);
  const known = listMedia({ search: filename }).items.find((m) => m.filename === filename);
  if (known) return known.id;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const media = await createMedia({ bytes: Buffer.from(await res.arrayBuffer()), filename });
    updateMediaAlt(media.id, alt);
    return media.id;
  } catch (err) {
    console.warn(`Skipped the photo ${url}: ${err.message}`);
    return undefined;
  }
}

/** Swaps the photos of a page and its cards for images in the library. */
async function withImages({ photo, blocks, ...page }) {
  const result = photo ? { ...page, photo, image: await photoId(photo) } : page;
  if (!blocks) return result;

  result.blocks = [];
  for (const [type, fields] of blocks) {
    if (type !== 'cards') {
      result.blocks.push([type, fields]);
      continue;
    }
    const items = [];
    for (const { photo: file, ...item } of fields.items) {
      items.push(file ? { ...item, image: await photoId(file) } : item);
    }
    result.blocks.push([type, { ...fields, items }]);
  }
  return result;
}

/** The blocks of a page's main content, in order: [type, fields]. */
function blocksOf({ headline, photo, image, subhead, intro, body, blocks = [] }) {
  const hero = { headline: { text: headline, level: 'h1' } };
  if (subhead) hero.subhead = subhead;
  if (image) Object.assign(hero, { image, caption: photo.caption, photoFocus: photo.focus });
  return [
    ['hero', hero],
    intro && ['intro', { text: intro }],
    body && ['rich-text-section', { body, maxWidth: 'narrow' }],
    ...blocks,
  ].filter(Boolean);
}

function createPage(layout, content) {
  const fields = { title: content.title, layout: layout.id };
  const page = createEntry({ contentType: 'page', fields });
  const rowsOf = (blocks) =>
    blocks.map(([contentType, blockFields]) =>
      row(createEntry({ contentType, fields: blockFields, parentId: page.id })),
    );

  const { sidebar } = content;
  updateEntry(page.id, {
    fields: {
      ...fields,
      body: rowsOf(blocksOf(content)),
      ...(sidebar && { hasSidebar: true, sidebar: rowsOf(sidebar) }),
    },
  });
  approveEntry(page.id);
  return page;
}

async function seed() {
  initDatabase(path.join(PROJECT_ROOT, 'data', 'cms.db'));
  await loadAllTypes(path.join(PROJECT_ROOT, 'content-types'));

  // Before the transaction, which can't wait for downloads.
  const pages = [];
  for (const page of PAGES) {
    pages.push(await withImages(page));
  }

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
    return ['/', ...pages.map((page) => createPage(layout, page).path)];
  })();

  for (const p of paths) console.log(`→ http://localhost:3000${p}`);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
