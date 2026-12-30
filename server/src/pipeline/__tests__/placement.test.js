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
import { describeSidebar } from '../sidebar.js';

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

function makePage(title, blocks, { parent, side, type = side && 'menu', layout, approve = true } = {}) {
  const fields = {
    title,
    ...(parent && { parent: parent.id }),
    ...(layout && { layout: layout.id }),
  };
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
      ...(type && { sidebarType: type }),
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

  it('shows breadcrumbs or not, as a page chooses', () => {
    const top = makePage('Crumbs', [text('t')], { side: [sidebar('Shared')] });
    const below = makePage('Below', [text('b')], { parent: top });
    const plain = makePage('No side', [hero('Big'), text('Words')]);
    const choose = (page, breadcrumbs) => {
      updateEntry(page.id, { fields: { ...getEntry(page.id).fields, breadcrumbs } });
      approveEntry(page.id);
      return describeSidebar(getEntry(page.id)).breadcrumbs;
    };
    expect(describeSidebar(getEntry(top.id)).breadcrumbs).toBe(true);
    expect(describeSidebar(getEntry(plain.id)).breadcrumbs).toBe(false);

    expect(choose(top, false)).toBe(false);
    expect(live('/crumbs')).toContain('Shared link');
    expect(crumbs(live('/crumbs'))).toEqual([]);
    expect(crumbs(live(below.path))).toHaveLength(3); // it chooses for itself

    expect(choose(plain, true)).toBe(true);
    const html = live('/no-side');
    expect(crumbs(html)).toEqual(['<a href="/">Home</a>', 'No side']);
    expect(html.indexOf('Big')).toBeLessThan(html.indexOf('breadcrumbs'));
    expect(html.indexOf('breadcrumbs')).toBeLessThan(html.indexOf('Words'));
  });

  it('hides the sidebar of a page without one, and keeps its content', () => {
    const page = makePage('Switched', [text('Words')], { side: [sidebar('Kept')] });
    const turn = (sidebarType) => {
      updateEntry(page.id, { fields: { ...getEntry(page.id).fields, sidebarType } });
    };
    turn('none');
    expect(live('/switched')).toContain('Kept link'); // until it is approved
    expect(renderPage(getEntry(page.id), siteConfig, 'preview')).not.toContain('Kept link');
    approveEntry(page.id);
    expect(live('/switched')).not.toContain('page-columns');
    turn('menu');
    approveEntry(page.id);
    expect(live('/switched')).toContain('Kept link');
  });

  it("adds a page's own blocks to what it inherits, and shows none while its own is empty", () => {
    const top = makePage('Parent', [], { side: [sidebar('Shared')] });
    makePage('Off', [text('o')], { parent: top, side: [sidebar('Mine')], type: 'inherit' });
    makePage('Empty', [text('e')], { parent: top, side: [] });
    expect(live('/parent/off')).toMatch(/Shared link[\s\S]*Mine link/);
    expect(live('/parent/empty')).not.toContain('page-columns');
  });

  describe('with the default of a layout', () => {
    const makeLayout = (name, sidebarType) => {
      const layout = createEntry({ contentType: 'layout', fields: { name, sidebarType } });
      approveEntry(layout.id);
      return layout;
    };
    const makeSection = (title, options) => {
      const top = makePage(title, [text('t')], options);
      updateEntry(top.id, { fields: { ...top.fields, sectionMenu: true } });
      approveEntry(top.id);
      return top;
    };

    it('follows it, unless the page chooses', () => {
      const top = makeSection('Wide', { side: [sidebar('Shared')] });
      const layout = makeLayout('Full width', 'none');
      makePage('Follows', [text('f')], { parent: top, layout, side: [sidebar('Mine')], type: '' });
      makePage('Chooses', [text('c')], { parent: top, layout, type: 'inherit' });

      const follows = live('/wide/follows');
      expect(follows).not.toContain('page-columns');
      expect(follows).not.toContain('Mine link');
      expect(crumbs(follows)).toHaveLength(3); // it is still in the section
      expect(live('/wide/chooses')).toContain('Shared link');
    });

    it('changes live pages once the layout is approved', () => {
      const top = makeSection('Changing', { side: [sidebar('Shared')] });
      const layout = makeLayout('Changes', 'inherit');
      makePage('Page', [text('p')], { parent: top, layout, side: [sidebar('Mine')], type: '' });
      expect(live('/changing/page')).toMatch(/section-menu[\s\S]*Shared link[\s\S]*Mine link/);
      updateEntry(layout.id, { fields: { ...layout.fields, sidebarType: 'content' } });
      expect(live('/changing/page')).toContain('Shared link');
      approveEntry(layout.id);
      const html = live('/changing/page');
      expect(html).toContain('Mine link');
      expect(html).not.toContain('Shared link');
      expect(html).not.toContain('section-menu');
    });

    it('tells the editor where each part comes from', () => {
      const top = makeSection('Origin', { side: [sidebar('Shared')] });
      const own = makeLayout('Plain one');
      const page = makePage('Part', [text('p')], { parent: top, layout: own, side: [sidebar('Mine')], type: '' });
      const { type, layout, parent, menu, parts } = describeSidebar(page);
      expect({ type, layout, parent }).toEqual({
        type: 'menu',
        layout: { id: own.id, name: 'Plain one', sidebarType: 'inherit', hasBlocks: false },
        parent: { id: top.id, title: 'Origin' },
      });
      expect(menu).toMatchObject({ label: 'Origin', items: [{ label: 'Part', current: true, items: [] }] });
      expect(parts.map((part) => [part.page.title, part.blocks[0].fields.title])).toEqual([
        ['Origin', 'Shared'],
        ['Part', 'Mine'],
      ]);
    });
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
    updateEntry(page.id, { fields: { ...page.fields, sidebarType: 'none' } });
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
