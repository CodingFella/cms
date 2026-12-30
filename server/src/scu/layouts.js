// server/src/scu/layouts.js
// The two layouts of the Santa Clara site, for seed-scu.js and import-scu.js.

import { all } from '../db/index.js';
import { approveEntry, createEntry, getEntry, updateEntry } from '../models/entries.js';
import { LIVE } from './site.js';

export const link = (label, url) => ({ label, url });
export const linkList = (links) =>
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

/** Makes a layout of the blocks, given as [type, fields], and publishes it. */
function createLayout(fields, blocks) {
  const layout = createEntry({ contentType: 'layout', fields: { ...fields, composition: [] } });
  const composition = blocks.map(([contentType, blockFields]) => {
    const block = createEntry({ contentType, fields: blockFields, parentId: layout.id });
    return { row: [{ blockId: block.id, span: 12 }] };
  });
  updateEntry(layout.id, { fields: { ...fields, composition } });
  approveEntry(layout.id);
  return getEntry(layout.id);
}

export const createMainLayout = () =>
  createLayout({ name: 'Main', isDefault: true }, [
    ['site-header', HEADER],
    ['site-footer', FOOTER],
  ]);

/** For the sites of departments, whose names and menus are on their main pages. */
export const createDepartmentLayout = () =>
  createLayout({ name: 'Department' }, [
    [
      'department-header',
      {
        utilityLinks: [
          link('Offices & Services', `${LIVE}/services/`),
          link('Schools & Centers', `${LIVE}/schools-and-centers/`),
        ],
        searchUrl: HEADER.searchUrl,
      },
    ],
    ['site-footer', { ...FOOTER, useDepartment: true }],
  ]);

/** The department layout, made if this database doesn't have it yet. */
export function departmentLayout() {
  const known = all(
    `SELECT id FROM entries WHERE entry_type = 'layout' AND deleted_at IS NULL
       AND json_extract(fields, '$.name') = 'Department' LIMIT 1`,
  )[0];
  return known ? getEntry(known.id) : createDepartmentLayout();
}
