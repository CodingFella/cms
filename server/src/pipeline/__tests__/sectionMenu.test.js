// server/src/pipeline/__tests__/sectionMenu.test.js
// The menu a section gets from the page tree.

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
import { listTree, reorderTree, TreeChangedError } from '../../models/tree.js';
import { loadAllTypes } from '../../types/loader.js';
import { registerHelpers } from '../helpers.js';
import { renderPage } from '../page.js';

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-menu-'));
const siteConfig = { site: { name: 'Test', baseUrl: 'http://localhost:3000' } };
afterAll(() => fs.rmSync(temp, { recursive: true, force: true }));

const add = (contentType, fields, parent, approve = true) => {
  const { id } = createEntry({ contentType, fields: { ...fields, ...(parent && { parent: parent.id }) } });
  if (approve) approveEntry(id);
  return getEntry(id);
};
const page = (title, parent, fields = {}, approve) =>
  add('page', { title, body: [], ...fields }, parent, approve);
const link = (label, url, parent, approve) => add('link', { label, url }, parent, approve);
const edit = (entry, fields) => updateEntry(entry.id, { fields: { ...getEntry(entry.id).fields, ...fields } });

/** The menu as text: "> " per level, "*" for the branch, "**" for the current page. */
function menuOf(html) {
  const nav = html.match(/<nav class="section-menu".*?<\/nav>/s)?.[0];
  if (!nav) return null;
  let depth = 0;
  let branch = false;
  const lines = [];
  for (const [tag, name, url, current, label] of nav.matchAll(
    /<(\/?ul|li[^>]*|a href="([^"]*)"( aria-current="page")?>([^<]*))/g,
  )) {
    if (name === 'ul') depth++;
    else if (name === '/ul') depth--;
    else if (tag.startsWith('<li')) branch = name.includes('is-branch');
    else {
      const mark = current ? '**' : branch ? '*' : '';
      lines.push(`${'> '.repeat(depth)}${mark}${label} ${url}`);
      branch = false;
    }
  }
  return lines;
}
const live = (entry) => menuOf(renderPage(getEntryByPath(getEntry(entry.id).live_path), siteConfig, 'live'));
const preview = (entry) => menuOf(renderPage(getEntry(entry.id), siteConfig, 'preview'));

let top, one, sub, two;
beforeEach(async () => {
  initDatabase(path.join(temp, `${Math.random()}.db`));
  registerHelpers();
  await loadAllTypes(new URL('../../../../content-types/', import.meta.url).pathname);
  top = page('Top', null, { sectionMenu: true });
  one = page('One', top);
  sub = page('Sub', one);
  two = page('Two', top);
  page('Under two', two);
});

describe('the section menu', () => {
  it('lists the pages below its root, and opens only the branch of the page', () => {
    expect(live(top)).toEqual(['**Top /top', '> One /top/one', '> Two /top/two']);
    expect(live(sub)).toEqual([
      'Top /top',
      '> *One /top/one',
      '> > **Sub /top/one/sub',
      '> Two /top/two',
    ]);
  });

  it('comes first in the side column, with breadcrumbs above', () => {
    const block = createEntry({
      contentType: 'related-links',
      fields: { title: 'Related', links: [{ label: 'Elsewhere', url: '/x' }] },
      parentId: one.id,
    });
    edit(one, { sidebarType: 'menu', sidebar: [{ row: [{ blockId: block.id, span: 12 }] }] });
    approveEntry(one.id);
    const html = renderPage(getEntryByPath('/top/one'), siteConfig, 'live');
    const order = ['class="breadcrumbs"', '<aside', 'section-menu', 'Elsewhere'].map((s) => html.indexOf(s));
    expect(order[0]).toBeGreaterThan(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('starts at the nearest page that has one, and is not shown outside of it', () => {
    edit(one, { sectionMenu: true });
    approveEntry(one.id);
    expect(live(sub)).toEqual(['One /top/one', '> **Sub /top/one/sub']);
    expect(live(two)[0]).toBe('Top /top');
    expect(live(page('Alone'))).toBeNull();
    expect(live(page('Childless', null, { sectionMenu: true }))).toBeNull();
  });

  it('leaves out a hidden page and those below it, but still shows where they are', () => {
    const stories = page('Stories', one, { hideFromMenu: true });
    const story = page('A story', stories);
    expect(live(story)).toEqual([
      'Top /top',
      '> *One /top/one',
      '> > Sub /top/one/sub',
      '> Two /top/two',
    ]);
  });

  it('uses the menu name of a page, and escapes it', () => {
    edit(one, { menuLabel: 'First & <b>' });
    approveEntry(one.id);
    expect(live(two)).toContain('> First &amp; &lt;b&gt; /top/one');
  });

  it('lists links to other places, once they are published', () => {
    const draft = link('Calendar', 'https://example.com/?a=1&b=2', top, false);
    expect(live(top)).toHaveLength(3);
    expect(preview(top).at(-1)).toMatch(/^> Calendar https:/);
    approveEntry(draft.id);
    expect(live(top).at(-1)).toMatch(/^> Calendar https:\/\/example\.com\/\?a(=|&#x3D;)1&amp;b(=|&#x3D;)2$/);
    expect(getEntry(draft.id)).toMatchObject({ slug: null, path: null });
  });

  it('shows visitors only what is approved, where it is approved', () => {
    edit(two, { hideFromMenu: true });
    page('New', top, {}, false);
    edit(sub, { parent: top.id });
    expect(live(one)).toEqual([
      'Top /top',
      '> **One /top/one',
      '> > Sub /top/one/sub',
      '> Two /top/two',
    ]);
    expect(preview(one)).toEqual([
      'Top /top',
      '> **One /top/one',
      '> New /top/new',
      '> Sub /top/sub',
    ]);
    approveEntry(sub.id);
    expect(live(one)).toEqual(['Top /top', '> **One /top/one', '> Two /top/two', '> Sub /top/sub']);
  });
});

describe('the order of the page tree', () => {
  it('changes on the live site at once, and publishes nothing', () => {
    const calendar = link('Calendar', '/cal', top);
    edit(two, { title: 'Two changed' });
    reorderTree(top.id, [calendar.id, two.id, one.id]);
    expect(live(top)).toEqual(['**Top /top', '> Calendar /cal', '> Two /top/two', '> One /top/one']);
    expect(getEntry(two.id).unpublished_changes).toBe(true);
    // The next one goes last.
    page('Three', top);
    expect(live(top).at(-1)).toBe('> Three /top/three');
  });

  it('refuses a list that is not exactly the current one', () => {
    for (const ids of [[one.id], [one.id, one.id], [one.id, two.id, sub.id], [one.id, sub.id]]) {
      expect(() => reorderTree(top.id, ids)).toThrow(TreeChangedError);
    }
    expect(live(top)).toEqual(['**Top /top', '> One /top/one', '> Two /top/two']);
  });

  it('takes the links below a deleted page along', () => {
    const calendar = link('Calendar', '/cal', two);
    deleteEntry(two.id);
    expect(listTree().map(({ id }) => id)).not.toContain(calendar.id);
    expect(live(top)).toEqual(['**Top /top', '> One /top/one']);
  });
});
