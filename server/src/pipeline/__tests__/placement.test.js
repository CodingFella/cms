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
const sidebar = (title) => ['sidebar', { title, links: [{ label: `${title} link`, url: '/x' }] }];

function makePage(title, blocks, { parent, approve = true } = {}) {
  const fields = { title, ...(parent && { parent: parent.id }) };
  const page = createEntry({ contentType: 'page', fields });
  const body = blocks.map(([contentType, blockFields]) => {
    const block = createEntry({ contentType, fields: blockFields, parentId: page.id });
    return { row: [{ blockId: block.id, span: 12 }] };
  });
  updateEntry(page.id, { fields: { ...fields, body } });
  if (approve) approveEntry(page.id);
  return getEntry(page.id);
}
const live = (at) => renderPage(getEntryByPath(at), siteConfig, 'live');
const crumbs = (html) =>
  [...(html.match(/<nav class="breadcrumbs".*?<\/nav>/s)?.[0] ?? '').matchAll(/<li.*?>(.*?)<\/li>/g)].map((m) => m[1]);

describe('placement', () => {
  it('puts the banner above the columns, wherever the sidebar is in the body', () => {
    makePage('About', [hero('Big'), sidebar('Section'), text('Words')]);
    const html = live('/about');
    const order = ['Big', 'breadcrumbs', 'page-columns', 'Words', '<aside', 'Section link'].map((s) =>
      html.indexOf(s),
    );
    expect(order.every((at) => at > -1)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it('puts side cards in the side column, below the sidebar', () => {
    const card = ['side-card', { title: 'Hours', body: '<p>9 to 5</p>' }];
    makePage('Hours page', [sidebar('Section'), text('Words'), card]);
    const side = live('/hours-page').split('<aside')[1];
    expect(side).toMatch(/Section link[\s\S]*Hours[\s\S]*9 to 5/);
    expect(side).not.toContain('Words');
  });

  it('keeps a hero further down in the content', () => {
    makePage('Late', [text('First'), hero('Later'), sidebar('S')]);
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
    const top = makePage('Top & co', [sidebar('Shared')]);
    const middle = makePage('Middle', [text('m')], { parent: top });
    makePage('Leaf', [text('leaf')], { parent: middle });
    makePage('Own', [sidebar('Mine')], { parent: middle });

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

  it('shows visitors nothing of a parent that was never published, but previews it', () => {
    const secret = makePage('Secret', [sidebar('Hidden')], { approve: false });
    const child = makePage('Child', [text('c')], { parent: secret });
    const html = live(getEntry(child.id).live_path);
    expect(html).not.toContain('Hidden');
    expect(html).not.toContain('Secret');
    expect(renderPage(child, siteConfig, 'preview')).toContain('Hidden link');
  });
});
