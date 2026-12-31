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

  describe('the full width line', () => {
    const withLine = (title, index, options) => {
      const page = makePage(title, [hero('Big'), text('Beside'), text('Below')], options);
      const body = page.fields.body.map((row, i) => (i === index ? { ...row, fullWidth: true } : row));
      updateEntry(page.id, { fields: { ...page.fields, body } });
      approveEntry(page.id);
      return live(page.path);
    };
    const side = [sidebar('Section')];

    it('puts what is below it after the sidebar', () => {
      const html = withLine('Below side', 2, { side });
      expect(html).toMatch(/page-columns[\s\S]*Beside[\s\S]*<aside[\s\S]*Section link[\s\S]*<\/aside><\/div><div class="row[\s\S]*Below/);
    });

    it('changes nothing with nothing above it, or without a sidebar', () => {
      const html = withLine('Line on top', 1, { side });
      expect(html.indexOf('Below')).toBeLessThan(html.indexOf('<aside'));
      expect(withLine('Line without side', 2, { type: 'none' })).not.toContain('page-columns');
      expect(describeSidebar(getEntryByPath('/line-without-side')).hasColumn).toBe(false);
      expect(describeSidebar(getEntryByPath('/below-side')).hasColumn).toBe(true);
    });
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

  describe('title', () => {
    const titles = (html) => [...html.matchAll(/<h1.*?<\/h1>/gs)].map(([h1]) => h1);
    const shown = (title) => `<h1 class="page-title">${title}</h1>`;
    const hidden = (title) => `<h1 class="sr-only">${title}</h1>`;
    const save = (page, fields) => {
      updateEntry(page.id, { fields: { ...getEntry(page.id).fields, ...fields } });
      return describeSidebar(getEntry(page.id)).showTitle;
    };

    it('is at the top, above the breadcrumbs', () => {
      makePage('Q & A', [text('Words')], { side: [sidebar('S')] });
      const html = live('/q-and-a');
      expect(titles(html)).toEqual([shown('Q &amp; A')]);
      expect(html).toMatch(/page-title[\s\S]*breadcrumbs[\s\S]*page-columns/);
    });

    it('leaves its place to a banner with a headline of the first level', () => {
      const banner = makePage('Banner', [hero('Big')]);
      expect(describeSidebar(banner).showTitle).toBe(false);
      expect(titles(live('/banner'))).toHaveLength(1);
      expect(live('/banner')).not.toContain(shown('Banner'));

      makePage('Lower', [['hero', { headline: { text: 'Second', level: 'h2' } }]]);
      expect(titles(live('/lower'))).toEqual([shown('Lower')]);
      makePage('Further down', [text('First'), hero('Later')]);
      expect(live('/further-down')).toContain(shown('Further down'));
    });

    it('goes by the banner that visitors get, until the new one is approved', () => {
      const page = makePage('Pending banner', [['hero', { headline: { text: 'Sub', level: 'h2' } }]]);
      const { blockId } = page.fields.body[0].row[0];
      updateEntry(blockId, { fields: { headline: { text: 'Main', level: 'h1' } } });
      expect(live('/pending-banner')).toContain(shown('Pending banner'));
      const preview = () => renderPage(getEntry(page.id), siteConfig, 'preview');
      expect(preview()).not.toContain('page-title">Pending banner');
      const draft = { ...getEntry(blockId), fields: { headline: { text: 'Sub', level: 'h2' } } };
      const unsaved = renderPage(getEntry(page.id), siteConfig, 'preview', new Map([[blockId, draft]]));
      expect(unsaved).toContain(shown('Pending banner'));
    });

    it('shows or not, as a page chooses, but stays there for screen readers', () => {
      const page = makePage('Chosen', [text('Words')]);
      expect(describeSidebar(page).showTitle).toBe(true);
      expect(save(page, { showTitle: false })).toBe(false);
      expect(titles(live('/chosen'))).toEqual([shown('Chosen')]); // until it is approved
      approveEntry(page.id);
      expect(titles(live('/chosen'))).toEqual([hidden('Chosen')]);

      const banner = makePage('Both', [hero('Big')]);
      expect(save(banner, { showTitle: true })).toBe(true);
      approveEntry(banner.id);
      expect(live('/both')).toMatch(/page-title">Both<[\s\S]*Big/);
    });

    it('is only for screen readers on the home page', () => {
      const home = getEntryByPath('/home') || makePage('Home', []);
      expect(describeSidebar(home).showTitle).toBe(false);
      expect(titles(live('/home'))).toEqual([hidden('Home')]);
    });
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

  it("adds a page's own blocks to what it inherits, and leaves its own empty", () => {
    const top = makePage('Parent', [], { side: [sidebar('Shared')] });
    makePage('Off', [text('o')], { parent: top, side: [sidebar('Mine')], type: 'inherit' });
    makePage('Empty', [text('e')], { parent: top, side: [] });
    expect(live('/parent/off')).toMatch(/Shared link[\s\S]*Mine link/);
    expect(live('/parent/empty')).not.toContain('Shared link');
  });

  it('keeps the space of an empty sidebar that was chosen, also for the pages that follow', () => {
    const top = makePage('Bare', [text('b')], { type: 'content' });
    makePage('Follower', [text('f')], { parent: top, type: 'inherit' });
    makePage('Menu', [text('m')], { type: 'menu' });
    for (const at of ['/bare', '/bare/follower', '/menu']) {
      expect(live(at)).toContain('page-columns');
      expect(live(at)).not.toContain('<aside');
    }
    makePage('Unset', [text('u')], { type: '' });
    makePage('Nothing above', [text('n')], { type: 'inherit' });
    makePage('Wide one', [text('w')], { type: 'none' });
    for (const at of ['/unset', '/nothing-above', '/wide-one']) {
      expect(live(at)).not.toContain('page-columns');
    }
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
    edit('sidebar', { ...getEntry(page.fields.sidebar[0].row[0].blockId).fields, title: 'New' });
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
