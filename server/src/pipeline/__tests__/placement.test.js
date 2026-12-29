// server/src/pipeline/__tests__/placement.test.js
// Banners, the side column that a section shares, and breadcrumbs.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { initDatabase } from '../../db/index.js';
import { approveEntry, createEntry, getEntryByPath, getEntry, updateEntry } from '../../models/entries.js';
import { loadAllTypes } from '../../types/loader.js';
import { registerHelpers } from '../helpers.js';
import { renderPage } from '../page.js';

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-placement-'));
const siteConfig = { site: { name: 'Test', baseUrl: 'http://localhost:3000' } };

beforeAll(async () => {
  initDatabase(path.join(temp, 'test.db'));
  registerHelpers();
  await loadAllTypes(new URL('../../../../content-types/', import.meta.url).pathname);
});
afterAll(() => fs.rmSync(temp, { recursive: true, force: true }));

const hero = (text) => ['hero', { headline: { text, level: 'h1' } }];
const text = (body) => ['rich-text-section', { body: `<p>${body}</p>` }];
const sidebar = (title) => ['related-links', { title, links: [{ label: `${title} link`, url: '/x' }] }];

function makePage(title, blocks, { parent, side, on = !!side, approve = true } = {}) {
  const fields = { title, ...(parent && { parent: parent.id }) };
  const page = createEntry({ contentType: 'page', fields });
  const rowsOf = (list) =>
    list.map(([contentType, blockFields]) => {
      const block = createEntry({ contentType, fields: blockFields, parentId: page.id });
      return { row: [{ blockId: block.id, span: 12 }] };
    });
  updateEntry(page.id, {
    fields: {
      ...fields,
      body: rowsOf(blocks),
      hasSidebar: on,
      ...(side && { sidebar: rowsOf(side) }),
    },
  });
  if (approve) approveEntry(page.id);
  return getEntry(page.id);
}
const live = (at) => renderPage(getEntryByPath(at), siteConfig, 'live');
const crumbs = (html) =>
  [...(html.match(/<nav class="breadcrumbs".*?<\/nav>/s)?.[0] ?? '').matchAll(/<li.*?>(.*?)<\/li>/g)].map((m) => m[1]);

describe('placement', () => {
  it('puts the banner above the columns', () => {
    makePage('About', [hero('Big'), text('Words')], { side: [sidebar('Section')] });
    const html = live('/about');
    const order = ['Big', 'breadcrumbs', 'page-columns', 'Words', '<aside', 'Section link'].map((s) =>
      html.indexOf(s),
    );
    expect(order.every((at) => at > -1)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('shows the blocks of the sidebar in order, text included', () => {
    const card = ['side-card', { title: 'Hours', body: '<p>9 to 5</p>' }];
    makePage('Hours page', [text('Words')], { side: [sidebar('Section'), card, text('Call us')] });
    const side = live('/hours-page').split('<aside')[1];
    expect(side).toMatch(/Section link[\s\S]*Hours[\s\S]*9 to 5[\s\S]*Call us/);
    expect(side).not.toContain('Words');
  });

  it('keeps a hero further down in the content', () => {
    makePage('Late', [text('First'), hero('Later')], { side: [sidebar('S')] });
    const html = live('/late');
    expect(html.indexOf('page-columns')).toBeLessThan(html.indexOf('Later'));
  });

  it('renders a page without a side column as before', () => {
    makePage('Plain', [hero('Hello'), text('Words')]);
    const html = live('/plain');
    expect(html).not.toContain('page-columns');
    expect(html).not.toContain('breadcrumbs');
  });

  it("shares a section's sidebar with the pages below, until one has its own", () => {
    const top = makePage('Top & co', [], { side: [sidebar('Shared')] });
    const middle = makePage('Middle', [text('m')], { parent: top });
    makePage('Leaf', [text('leaf')], { parent: middle });
    makePage('Own', [], { side: [sidebar('Mine')], parent: middle });

    const leaf = live(getEntry(middle.id).path + '/leaf');
    expect(leaf).toContain('Shared link');
    expect(crumbs(leaf)).toEqual([
      '<a href="/">Home</a>',
      `<a href="${top.path}">Top &amp; co</a>`,
      `<a href="${middle.path}">Middle</a>`,
      'Leaf',
    ]);
    const own = live(`${middle.path}/own`);
    expect(own).toContain('Mine link');
    expect(own).not.toContain('Shared link');
  });

  it('leaves only the home page of the site out of the breadcrumbs', () => {
    const home = makePage('Home', []);
    const section = makePage('Housing', [], { parent: home, side: [sidebar('S')] });
    const inner = makePage('Home', [], { parent: section });
    makePage('Rooms', [], { parent: inner });
    expect(crumbs(live('/home/housing/home/rooms'))).toEqual([
      '<a href="/">Home</a>',
      '<a href="/home/housing">Housing</a>',
      '<a href="/home/housing/home">Home</a>',
      'Rooms',
    ]);
  });

  it('hides a sidebar that is off, and keeps its content', () => {
    const page = makePage('Switched', [text('Words')], { side: [sidebar('Kept')] });
    const turn = (hasSidebar) => {
      updateEntry(page.id, { fields: { ...getEntry(page.id).fields, hasSidebar } });
    };
    turn(false);
    expect(live('/switched')).toContain('Kept link'); // until it is approved
    expect(renderPage(getEntry(page.id), siteConfig, 'preview')).not.toContain('Kept link');
    approveEntry(page.id);
    expect(live('/switched')).not.toContain('page-columns');
    turn(true);
    approveEntry(page.id);
    expect(live('/switched')).toContain('Kept link');
  });

  it("shows the section's sidebar while a page's own is off, and none while its own is empty", () => {
    const top = makePage('Parent', [], { side: [sidebar('Shared')] });
    makePage('Off', [text('o')], { parent: top, side: [sidebar('Mine')], on: false });
    makePage('Empty', [text('e')], { parent: top, side: [] });
    expect(live('/parent/off')).toContain('Shared link');
    expect(live('/parent/off')).not.toContain('Mine link');
    expect(live('/parent/empty')).not.toContain('page-columns');
  });

  it('knows when what waits for approval is in the sidebar', () => {
    const page = makePage('Waiting', [text('Words')], { side: [sidebar('S')] });
    const state = () => {
      const { unpublished_changes, unpublished_sidebar } = getEntry(page.id);
      return [unpublished_changes, unpublished_sidebar];
    };
    const edit = (field, fields) =>
      updateEntry(page.fields[field][0].row[0].blockId, { fields });
    expect(state()).toEqual([false, false]);
    edit('body', { body: '<p>New</p>' });
    expect(state()).toEqual([true, false]);
    edit('sidebar', { title: 'New' });
    expect(state()).toEqual([true, true]);
    approveEntry(page.id);
    expect(state()).toEqual([false, false]);
    updateEntry(page.id, { fields: { ...page.fields, hasSidebar: false } });
    expect(state()).toEqual([true, true]);
  });

  it('shows visitors nothing of a parent that was never published, but previews it', () => {
    const secret = makePage('Secret', [], { side: [sidebar('Hidden')], approve: false });
    const child = makePage('Child', [text('c')], { parent: secret });
    const html = live(getEntry(child.id).live_path);
    expect(html).not.toContain('Hidden');
    expect(html).not.toContain('Secret');
    expect(renderPage(child, siteConfig, 'preview')).toContain('Hidden link');
  });
});
