// A content field: text with blocks in between, inside of one block (content.js).

import { beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDatabase } from '../../db/index.js';
import { contentTags, shiftHeadings } from '../../content.js';
import { approveEntry, createEntry, updateEntry } from '../../models/entries.js';
import { findErrors } from '../../models/entryErrors.js';
import { sanitizeFields } from '../../sanitize.js';
import { loadAllTypes } from '../../types/loader.js';
import { schemaOf } from '../../types/registry.js';
import { checkFields } from '../../types/schemaRules.js';
import { validateFields } from '../../validation.js';
import { renderPage } from '../page.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const siteConfig = JSON.parse(fs.readFileSync(path.join(root, 'site.config.json'), 'utf8'));

beforeAll(async () => {
  initDatabase(':memory:');
  await loadAllTypes(path.join(root, 'content-types'));
});

const heading = { text: 'Item', level: 'h2' };
const table = { columns: [{ text: '' }, { text: 'Units' }], rows: [['Arts', '175']] };
const tableBlock = { type: 'data-table', fields: { title: 'Units', table } };
const image = (position) => ({ type: 'image', fields: { image: 'sample-image', position } });
const fieldsOf = (...bodies) => ({ items: bodies.map((body) => ({ heading, body })) });
const errorsOf = (body) => validateFields(schemaOf('accordion'), fieldsOf(body), schemaOf);

let pages = 0;
/** A page with one accordion, as visitors or its preview show it. */
function pageWith(fields) {
  const title = `Page ${(pages += 1)}`;
  const page = createEntry({ contentType: 'page', fields: { title } });
  const block = createEntry({ contentType: 'accordion', fields, parentId: page.id, validate: false });
  const body = [{ row: [{ blockId: block.id, span: 12 }] }];
  const saved = updateEntry(page.id, { fields: { title, body } });
  return { page: saved, block, html: renderPage(saved, siteConfig, 'preview') };
}

describe('rendering', () => {
  it('shows text and blocks in their order', () => {
    const { html } = pageWith(fieldsOf([{ text: '<p>Before</p>' }, tableBlock, { text: '<p>After</p>' }]));
    expect(html).toMatch(/<p>Before<\/p><\/div><div class="content-block">[\s\S]*<caption[\s\S]*Units[\s\S]*<\/div><div class="rich-text rich-text-compact"><p>After/);
  });

  it('lets text run around a photo that has a side, and only then', () => {
    const float = /class="content-block float-row"><div class="float-photo" data-side="right">[\s\S]*<p>Text/;
    const text = { text: '<p>Text</p>' };
    expect(pageWith(fieldsOf([image('right'), text])).html).toMatch(float);
    expect(pageWith(fieldsOf([image('full'), text])).html).not.toContain('float-row');
    expect(pageWith(fieldsOf([image('right')])).html).not.toContain('float-row');
  });

  it('shows visitors the approved content while a draft waits', () => {
    const { page, block } = pageWith(fieldsOf([{ text: '<p>First</p>' }]));
    const live = approveEntry(page.id);
    updateEntry(block.id, { fields: fieldsOf([tableBlock]) });
    expect(renderPage(live, siteConfig, 'live')).toContain('<p>First</p>');
    expect(renderPage(live, siteConfig, 'live')).not.toContain('<table');
    expect(renderPage(live, siteConfig, 'preview')).toContain('<table');
  });
});

describe('saving', () => {
  const sanitized = (body) => sanitizeFields(schemaOf('accordion'), fieldsOf(body)).items[0].body;

  it('sanitizes the text, and the rich text of blocks', () => {
    const def = { type: 'content', allowedTags: ['p'], allowedTypes: ['side-card'] };
    const schema = { fields: { body: def } };
    const body = [
      { text: '<p>Hi<script>x</script></p>', extra: 1 },
      { type: 'side-card', fields: { body: '<p onclick="x">Card</p>' } },
      { type: 'nope', fields: { body: '<script>x</script>' } },
    ];
    expect(sanitizeFields(schema, { body }).body).toEqual([
      { text: '<p>Hi</p>' },
      { type: 'side-card', fields: { body: '<p>Card</p>' } },
    ]);
  });

  it('takes HTML by itself as text, which imports and old content have', () => {
    expect(sanitized('<p>Hi</p><script>x</script>')).toEqual([{ text: '<p>Hi</p>' }]);
  });

  it('never prints what is no content', () => {
    const { html } = pageWith(fieldsOf([{ text: ['<script>bad</script>'] }]));
    expect(html).not.toContain('bad');
  });
});

describe('errors', () => {
  it('finds those of blocks, by their place', () => {
    const { errors, malformed } = errorsOf([{ text: '<p>A</p>' }, { type: 'image', fields: {} }]);
    expect(errors).toEqual({ 'items.0.body.1.image': 'Required field is missing' });
    expect(malformed).toEqual({});
  });

  it('counts them on the page, which then cannot be published', () => {
    const { page } = pageWith(fieldsOf([{ type: 'image', fields: {} }]));
    expect(findErrors(page).counts).toEqual({ body: 1 });
  });

  it('refuses other blocks and other data', () => {
    expect(errorsOf([{ type: 'hero', fields: {} }]).errors['items.0.body.0']).toMatch(/can't be used here/);
    expect(errorsOf([{ type: 'nope', fields: {} }]).malformed['items.0.body']).toMatch(/no block type/);
    expect(errorsOf([{ text: 1 }]).malformed['items.0.body']).toBe('Must be text and blocks');
  });

  it('wants headings to be smaller than the one of the item', () => {
    expect(errorsOf([{ text: '<h2>A</h2>' }]).errors['items.0.body']).toMatch(/smaller/);
    expect(errorsOf([{ text: '<h3>A</h3><h4 id="x">B</h4>' }]).errors).toEqual({});
  });
});

describe('headings below another', () => {
  const def = { allowedTags: ['p', 'h3', 'h4', 'h5', 'br'] };

  it('offers the next two levels', () => {
    expect(contentTags(def, 2)).toEqual(['p', 'h3', 'h4', 'br']);
    expect(contentTags(def, 3)).toEqual(['p', 'h4', 'h5', 'br']);
    expect(contentTags(def, null)).toEqual(def.allowedTags);
  });

  it('moves them along', () => {
    const at = (html) => [{ text: html }, tableBlock];
    const html = '<h3 class="x">A</h3><h4>B</h4><p>h3</p>';
    const lower = '<h4 class="x">A</h4><h5>B</h5><p>h3</p>';
    expect(shiftHeadings(at(html), 2, 3)).toEqual(at(lower));
    expect(shiftHeadings(at(lower), 3, 2)).toEqual(at(html));
  });
});

it('lets a type choose only simple blocks for its content', () => {
  const check = (...allowedTypes) => {
    const errors = {};
    const body = { type: 'content', label: 'Content', allowedTags: ['p'], allowedTypes };
    checkFields({ body }, {}, errors, schemaOf);
    return errors;
  };
  expect(check('image', 'buttons')).toEqual({});
  for (const name of ['hero', 'accordion', 'page', 'nope']) {
    expect(check(name)['fields.body'], name).toMatch(/simple blocks/);
  }
});
