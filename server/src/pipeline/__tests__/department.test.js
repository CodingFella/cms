// server/src/pipeline/__tests__/department.test.js
// The name, menu and footer that a department's pages share.

import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { initDatabase } from '../../db/index.js';
import {
  approveEntry,
  createEntry,
  deleteEntry,
  getEntry,
  getEntryByPath,
  updateEntry,
} from '../../models/entries.js';
import { SAMPLE_IMAGE } from '../../models/media.js';
import { loadAllTypes } from '../../types/loader.js';
import { registerHelpers } from '../helpers.js';
import { renderPage } from '../page.js';
import { registerPartials } from '../partials.js';
import { describeSidebar } from '../sidebar.js';

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-department-'));
const siteConfig = { site: { name: 'Test', baseUrl: 'http://localhost:3000' } };
afterAll(() => fs.rmSync(temp, { recursive: true, force: true }));

const add = (contentType, fields, parent, approve = true) => {
  const { id } = createEntry({
    contentType,
    fields: { ...fields, ...(parent && { parent: parent.id }) },
  });
  if (approve) approveEntry(id);
  return getEntry(id);
};
const page = (title, parent, fields = {}, approve) =>
  add('page', { title, body: [], ...fields }, parent, approve);
const edit = (entry, fields) =>
  updateEntry(entry.id, { fields: { ...getEntry(entry.id).fields, ...fields } });

function layout(name, blocks, fields) {
  const { id } = createEntry({ contentType: 'layout', fields: { name, composition: [] } });
  const composition = blocks.map(([contentType, blockFields]) => ({
    row: [{ blockId: createEntry({ contentType, fields: blockFields, parentId: id }).id, span: 12 }],
  }));
  updateEntry(id, { fields: { name, composition, ...fields } });
  approveEntry(id);
  return getEntry(id);
}

const headerHtml = (html) => html.match(/<header class="department-header[^"]*">.*?<\/header>/s)?.[0];

/** The header as text: its name, then each item, with "> " for those below it. */
function headerOf(html) {
  const header = headerHtml(html);
  if (!header) return null;
  const [, url, name] = header.match(/text-department-name.*?href="([^"]*)">([^<]*)/s);
  const menu = header.match(/<ul class="menu department-menu">(.*?)<\/nav>/s)[1];
  let below = false;
  const items = [];
  for (const [tag, itemUrl, current, label] of menu.matchAll(
    /<\/?details|<a href="([^"]*)"( aria-current="page")?>([^<]*)/g,
  )) {
    if (tag === '<details') below = true;
    else if (tag === '</details') below = false;
    else items.push(`${below ? '> ' : ''}${current ? '*' : ''}${label} ${itemUrl}`);
  }
  return [`${name} ${url}`, ...items];
}
const liveHtml = (entry) =>
  renderPage(getEntryByPath(getEntry(entry.id).live_path), siteConfig, 'live');
const live = (entry) => headerOf(liveHtml(entry));
const preview = (entry) => headerOf(renderPage(getEntry(entry.id), siteConfig, 'preview'));

let main, department, admission, visits, tours, undergraduate, international;
beforeEach(async () => {
  initDatabase(path.join(temp, `${Math.random()}.db`));
  registerHelpers();
  registerPartials();
  await loadAllTypes(new URL('../../../../content-types/', import.meta.url).pathname);
  main = layout('Main', [], { isDefault: true });
  department = layout('Department', [
    ['department-header', {}],
    ['site-footer', { heading: 'University', copyright: 'University', useDepartment: true }],
  ]);
  admission = page('Admission', null, { layout: department.id });
  visits = page('Visits', admission);
  tours = page('Tours', visits);
  undergraduate = page('Undergraduate', admission);
  international = page('International Students', undergraduate);
});

describe('the menu of a department', () => {
  it('has pages from anywhere and URLs, in the order given', () => {
    const elsewhere = page('Elsewhere');
    edit(admission, {
      departmentMenu: [
        { page: international.id, label: 'International' },
        { page: visits.id },
        { label: 'Aid', url: 'https://example.com/aid' },
        { page: elsewhere.id },
      ],
    });
    approveEntry(admission.id);
    expect(live(tours)).toEqual([
      'Admission /admission',
      'International /admission/undergraduate/international-students',
      'Visits /admission/visits',
      '> *Tours /admission/visits/tours',
      'Aid https://example.com/aid',
      'Elsewhere /elsewhere',
    ]);
  });

  it('lists the pages and links below an item, unless they are hidden or it is turned off', () => {
    add('link', { label: 'Virtual', url: 'https://example.com/tour' }, visits);
    page('Hidden', visits, { hideFromMenu: true });
    edit(admission, {
      departmentMenu: [{ page: visits.id }, { page: undergraduate.id, showBelow: false }],
    });
    expect(preview(admission)).toEqual([
      'Admission /admission',
      'Visits /admission/visits',
      '> Tours /admission/visits/tours',
      '> Virtual https://example.com/tour',
      'Undergraduate /admission/undergraduate',
    ]);
  });

  it('leaves out for visitors what is not published or was deleted', () => {
    const draft = page('Draft', admission, {}, false);
    page('Draft below', visits, {}, false);
    edit(admission, {
      departmentMenu: [{ page: draft.id }, { page: visits.id }, { page: undergraduate.id }, {}],
    });
    approveEntry(admission.id);
    deleteEntry(undergraduate.id);
    expect(live(admission)).toEqual([
      'Admission /admission',
      'Visits /admission/visits',
      '> Tours /admission/visits/tours',
    ]);
    expect(preview(admission)).toContain('Draft /admission/draft');
  });

  it('goes live when the main page is approved', () => {
    edit(admission, { departmentName: 'Admissions', departmentUrl: '/start' });
    expect(live(tours)[0]).toBe('Admission /admission');
    expect(preview(tours)[0]).toBe('Admissions /start');
    approveEntry(admission.id);
    expect(live(tours)[0]).toBe('Admissions /start');
  });
});

describe('the links beside the logo', () => {
  it('are those of the department, then those of the layout, also in the menu on phones', () => {
    const header = getEntry(department.fields.composition[0].row[0].blockId);
    edit(header, { utilityLinks: [{ label: 'Services', url: '/services' }] });
    approveEntry(department.id);
    const departmentLinks = [{ label: 'Apply', url: 'https://example.com/apply' }, { label: 'No URL' }];
    updateEntry(admission.id, { fields: { ...admission.fields, departmentLinks }, validate: false });
    const linksOf = (html) =>
      [...headerHtml(html).matchAll(/<a[^>]*href="[^"]*(?:apply|services)">([^<]*)/g)].map(([, label]) => label);
    expect(linksOf(liveHtml(tours))).toEqual(['Services', 'Services']);
    expect(linksOf(renderPage(getEntry(tours.id), siteConfig, 'preview'))).toEqual(['Apply', 'Services', 'Apply', 'Services']);
  });
});

describe('which department a page is in', () => {
  it('is that of the nearest page with details of its own', () => {
    edit(undergraduate, { departmentStart: true, departmentName: 'Undergraduate Admission' });
    approveEntry(undergraduate.id);
    expect(live(international)[0]).toBe('Undergraduate Admission /admission/undergraduate');
    expect(live(visits)[0]).toBe('Admission /admission');
  });

  it('is none below a page with another layout', () => {
    edit(undergraduate, { layout: main.id });
    approveEntry(undergraduate.id);
    expect(live(international)).toBeNull();
    expect(live(tours)).not.toBeNull();
    expect(describeSidebar(getEntry(international.id)).department).toBeNull();
  });

  it('is told to the editor, with where the layout comes from', () => {
    const { inherited, department: details } = describeSidebar(getEntry(international.id));
    const from = { id: admission.id, title: 'Admission' };
    expect(inherited).toEqual({ layout: 'Department', from, levels: 2 });
    expect(details).toEqual({ page: from, name: 'Admission', items: 0, byLayout: true });
    // What it would be without the one it picked
    expect(describeSidebar(getEntry(admission.id)).inherited).toEqual({
      layout: 'Main',
      from: null,
      levels: 0,
    });
  });
});

describe('the logo of a department', () => {
  it('shows in place of its name, with only a link to the main site', () => {
    edit(admission, { departmentLogo: SAMPLE_IMAGE.id });
    approveEntry(admission.id);
    const header = headerHtml(liveHtml(tours));
    expect(header).not.toContain('text-department-name');
    expect(header).not.toContain('scu-logo.svg');
    expect(header).toMatch(/<a class="block[^>]*href="[^"]*"><img/);
    expect(header).toContain('scu.edu</a>');
  });
});

describe('the footer of a department', () => {
  const footerOf = (html) => html.match(/<footer.*?<\/footer>/s)[0];

  it('has its details, and those of the layout for what it leaves empty', () => {
    expect(footerOf(liveHtml(tours))).toContain('>University</h2>');
    edit(admission, {
      departmentFooterHeading: 'Admission Office',
      departmentAddress: '<p>408</p><script>alert(1)</script>',
    });
    approveEntry(admission.id);
    const footer = footerOf(liveHtml(tours));
    expect(footer).toContain('>Admission Office</h2>');
    expect(footer).toContain('<p>408</p>');
    expect(footer).not.toContain('alert');
    expect(footer).toContain(`${new Date().getFullYear()} University`);
  });
});
