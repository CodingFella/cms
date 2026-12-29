// server/src/pipeline/__tests__/page.test.js

import { describe, it, beforeAll, afterAll, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDatabase, run } from '../../db/index.js';
import { loadAllTypes } from '../../types/loader.js';
import { approveEntry, createEntry } from '../../models/entries.js';
import { registerHelpers } from '../helpers.js';
import { renderPage } from '../page.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../../../../');
const TEST_DB = '../data/test-page-render.db';

const siteConfig = {
  site: { name: 'Test Site', baseUrl: 'http://localhost:3000' },
};

let headerBlock, footerBlock, heroBlock, layout, page;

beforeAll(async () => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
  initDatabase(TEST_DB);
  registerHelpers();
  await loadAllTypes(path.join(PROJECT_ROOT, 'content-types'));

  // Create blocks for the layout
  headerBlock = createEntry({
    contentType: 'hero',
    fields: { headline: 'Site Header' },
  });
  footerBlock = createEntry({
    contentType: 'hero',
    fields: { headline: 'Site Footer' },
  });

  // Create the layout: header at position 0, slotPosition 1, footer at position 1
  layout = createEntry({
    contentType: 'layout',
    fields: {
      name: 'Main Layout',
      isDefault: true,
      composition: [
        { row: [{ blockId: headerBlock.id, span: 12 }] },
        { row: [{ blockId: footerBlock.id, span: 12 }] },
      ],
    },
  });

  // Create page body block
  heroBlock = createEntry({
    contentType: 'hero',
    fields: { headline: 'Page Hero Content' },
  });

  // Create a page (no explicit layout — uses default)
  page = createEntry({
    contentType: 'page',
    fields: {
      title: 'Test Page',
      body: [{ row: [{ blockId: heroBlock.id, span: 12 }] }],
    },
  });

  approveEntry(headerBlock.id);
  approveEntry(footerBlock.id);
  approveEntry(layout.id);
  approveEntry(heroBlock.id);
  approveEntry(page.id);
});

afterAll(() => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
});

describe('Page renderer', () => {
  it('puts only the page content in <main>', () => {
    const html = renderPage(page, siteConfig);
    const main = html.match(/<main id="content">([\s\S]*)<\/main>/)[1];
    expect(main).toContain('Page Hero Content');
    expect(main).not.toContain('Site Header');
    expect(main).not.toContain('Site Footer');
  });

  it('renders full HTML document with layout wrapping page content', () => {
    const html = renderPage(page, siteConfig);

    console.log('HTMLOutput', html);

    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('<html');
    expect(html).toContain('</html>');
  });

  it('header appears before page content, footer after', () => {
    const html = renderPage(page, siteConfig);

    const headerPos = html.indexOf('Site Header');
    const heroPos = html.indexOf('Page Hero Content');
    const footerPos = html.indexOf('Site Footer');

    expect(headerPos).toBeGreaterThan(-1);
    expect(heroPos).toBeGreaterThan(-1);
    expect(footerPos).toBeGreaterThan(-1);

    expect(headerPos).toBeLessThan(heroPos);
    expect(heroPos).toBeLessThan(footerPos);
  });

  it('page title appears in the document', () => {
    const html = renderPage(page, siteConfig);

    expect(html).toContain('Test Page');
  });

  it('site name appears in the document', () => {
    const html = renderPage(page, siteConfig);

    expect(html).toContain('Test Site');
  });

  it('page with explicit layout uses that layout', () => {
    const altHeader = createEntry({
      contentType: 'hero',
      fields: { headline: 'Alt Header' },
    });

    const altLayout = createEntry({
      contentType: 'layout',
      fields: {
        name: 'Alt Layout',
        isDefault: false,
        composition: [{ row: [{ blockId: altHeader.id, span: 12 }] }],
      },
    });

    const pageWithLayout = createEntry({
      contentType: 'page',
      fields: {
        title: 'Explicit Layout Page',
        layout: altLayout.id,
        body: [{ row: [{ blockId: heroBlock.id, span: 12 }] }],
      },
    });

    approveEntry(altHeader);
    approveEntry(altLayout);
    approveEntry(pageWithLayout);

    const html = renderPage(pageWithLayout, siteConfig);

    expect(html).toContain('Alt Header');
    expect(html).not.toContain('Site Header');
  });

  it('page with no layout and no default renders minimal HTML', () => {
    // Soft-delete all layouts so no default exists
    run(
      "UPDATE entries SET deleted_at = datetime('now') WHERE entry_type = 'layout'",
    );

    const orphanHero = createEntry({
      contentType: 'hero',
      fields: { headline: 'Orphan Hero' },
    });

    const orphanPage = createEntry({
      contentType: 'page',
      fields: {
        title: 'No Layout Page',
        body: [{ row: [{ blockId: orphanHero.id, span: 12 }] }],
      },
    });

    approveEntry(orphanHero);
    approveEntry(orphanPage);

    const html = renderPage(orphanPage, siteConfig);

    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('Orphan Hero');
    expect(html).not.toContain('Site Header');
    expect(html).toMatch(/<main id="content">[\s\S]*Orphan Hero[\s\S]*<\/main>/);

    // Restore layouts for other tests
    run("UPDATE entries SET deleted_at = NULL WHERE entry_type = 'layout'");
  });

  it('loads a client script once, however many blocks use it', () => {
    const accordion = () =>
      createEntry({
        contentType: 'accordion',
        fields: { items: [{ heading: { level: 'h2', text: 'A' } }] },
      });
    const container = createEntry({
      contentType: 'container',
      fields: { label: 'Box', grid: [{ row: [{ blockId: accordion().id, span: 12 }] }] },
    });
    const withBody = (...ids) =>
      renderPage(
        { ...page, fields: { ...page.fields, body: ids.map((blockId) => ({ row: [{ blockId, span: 12 }] })) } },
        siteConfig,
        'preview',
      );
    const scripts = (html) => html.match(/<script[^>]*>/g) || [];

    const script = '<script type="module" src="/assets/components/accordion.js">';
    expect(scripts(withBody(accordion().id, accordion().id))).toEqual([script]);
    expect(scripts(withBody(container.id))).toEqual([script]);
    expect(scripts(withBody(heroBlock.id))).toEqual([]);
  });
});
