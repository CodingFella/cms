// server/src/__tests__/sanitize.test.js
//
// richText sanitization on save + HTML escaping in the page shell.
// Run: npx vitest run server/src/__tests__/sanitize.test.js

import fs from 'node:fs';
import { describe, it, beforeAll, expect } from 'vitest';

import { initDatabase, run, generateId } from '../db/index.js';
import { register } from '../types/registry.js';
import { createEntry, updateEntry } from '../models/entries.js';
import { sanitizeFields } from '../sanitize.js';
import { renderPage } from '../pipeline/page.js';

const TEST_DB = '../data/test-sanitize.db';

const RICH_SCHEMA = {
  name: 'prose',
  entryType: 'block',
  display: { title: 'title' },
  fields: {
    title: { type: 'text', required: true },
    body: {
      type: 'richText',
      allowedTags: ['p', 'strong', 'em', 'a', 'ul', 'ol', 'li'],
    },
    items: {
      type: 'list',
      of: {
        type: 'object',
        fields: {
          body: { type: 'richText', allowedTags: ['p', 'strong'] },
        },
      },
    },
  },
};

beforeAll(() => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
  initDatabase(TEST_DB);

  const proseCtId = generateId('ct');
  run('INSERT INTO content_types (id, name, entry_type) VALUES (?, ?, ?)', [
    proseCtId,
    'prose',
    'block',
  ]);
  register('prose', {
    id: proseCtId,
    name: 'prose',
    entryType: 'block',
    schema: RICH_SCHEMA,
  });

  const pageCtId = generateId('ct');
  run('INSERT INTO content_types (id, name, entry_type) VALUES (?, ?, ?)', [
    pageCtId,
    'page',
    'page',
  ]);
  register('page', {
    id: pageCtId,
    name: 'page',
    entryType: 'page',
    schema: {
      name: 'page',
      entryType: 'page',
      slug: { source: 'title' },
      display: { title: 'title' },
      fields: {
        title: { type: 'text', required: true },
        body: { type: 'composition' },
      },
    },
  });
});

describe('sanitizeFields', () => {
  it('strips disallowed tags but keeps allowed ones', () => {
    const out = sanitizeFields(RICH_SCHEMA, {
      title: 't',
      body: '<p>ok <strong>bold</strong></p><script>alert(1)</script><iframe src="x"></iframe>',
    });
    expect(out.body).toBe('<p>ok <strong>bold</strong></p>');
  });

  it('strips event handlers and javascript: hrefs from allowed tags', () => {
    const out = sanitizeFields(RICH_SCHEMA, {
      title: 't',
      body: '<p onclick="alert(1)">x</p><a href="javascript:alert(1)">y</a><a href="https://ok.example">z</a>',
    });
    expect(out.body).not.toContain('onclick');
    expect(out.body).not.toContain('javascript:');
    expect(out.body).toContain('href="https://ok.example"');
  });

  it('sanitizes richText nested in list-of-object fields', () => {
    const out = sanitizeFields(RICH_SCHEMA, {
      title: 't',
      items: [{ body: '<p>ok</p><em>gone</em><script>alert(1)</script>' }],
    });
    // nested allowlist is tighter: em is not allowed there
    expect(out.items[0].body).toBe('<p>ok</p>gone');
  });

  it('keeps lead text only where the schema offers them', () => {
    const body = '<p class="lead big">Opening</p><p class="big">Text</p>';
    const lead = { fields: { body: { ...RICH_SCHEMA.fields.body, textStyles: ['lead'] } } };
    expect(sanitizeFields(lead, { body }).body).toBe('<p class="lead">Opening</p><p>Text</p>');
    expect(sanitizeFields(RICH_SCHEMA, { body }).body).toBe('<p>Opening</p><p>Text</p>');

    const list = '<ul class="list-columns-2 lead"><li><p>One</p></li></ul>';
    expect(sanitizeFields(lead, { body: list }).body).toBe(list);
    expect(sanitizeFields(RICH_SCHEMA, { body: list }).body).toBe(list.replace(' lead', ''));
  });

  it('leaves non-richText fields untouched', () => {
    const fields = { title: '<script>not html field</script>' };
    expect(sanitizeFields(RICH_SCHEMA, fields).title).toBe(fields.title);
  });

  // List style variants produced by the editor's toolbar picker
  // (RichTextField): <ol type> and start survive, ul markers ride on an
  // allowlisted class. Anything else on a list tag is stripped.
  it('keeps ol type/start and allowlisted ul marker classes', () => {
    const out = sanitizeFields(RICH_SCHEMA, {
      title: 't',
      body:
        '<ol type="i" start="3"><li><p>one</p></li></ol>' +
        '<ul class="list-square"><li><p>two</p></li></ul>' +
        '<ul class="list-disc"><li><p>three</p></li></ul>',
    });
    expect(out.body).toBe(
      '<ol type="i" start="3"><li><p>one</p></li></ol>' +
        '<ul class="list-square"><li><p>two</p></li></ul>' +
        '<ul class="list-disc"><li><p>three</p></li></ul>',
    );
  });

  it('keeps the columns of both kinds of list, next to a marker', () => {
    const body =
      '<ul class="list-circle list-columns-2"><li><p>one</p></li></ul>' +
      '<ol class="list-columns-3"><li><p>two</p></li></ol>';
    expect(sanitizeFields(RICH_SCHEMA, { title: 't', body }).body).toBe(body);
    const other = '<ol class="list-columns-9 list-disc"><li><p>x</p></li></ol>';
    expect(sanitizeFields(RICH_SCHEMA, { title: 't', body: other }).body).not.toContain('list-');
  });

  it('gives only a list without bullets the role that keeps it a list in Safari', () => {
    const clean = (body) => sanitizeFields(RICH_SCHEMA, { title: 't', body }).body;
    const bare = '<ul class="list-none list-columns-2" role="list"><li><p>one</p></li></ul>';
    expect(clean(bare.replace(' role="list"', ''))).toBe(bare);
    expect(clean(bare)).toBe(bare);
    expect(clean('<ul role="menu"><li><p>x</p></li></ul>')).toBe('<ul><li><p>x</p></li></ul>');
  });

  it('strips invalid ol types and unknown ul classes', () => {
    const out = sanitizeFields(RICH_SCHEMA, {
      title: 't',
      body:
        '<ol type="banana"><li><p>one</p></li></ol>' +
        '<ul class="evil-class"><li><p>two</p></li></ul>',
    });
    // sanitize-html empties an out-of-enum value but leaves the bare
    // attribute; browsers ignore <ol type> and Tiptap parses it as unset.
    expect(out.body).toBe(
      '<ol type><li><p>one</p></li></ol><ul><li><p>two</p></li></ul>',
    );
  });
});

describe('sanitization on save', () => {
  it('createEntry stores sanitized richText even with validate: false', () => {
    const entry = createEntry({
      contentType: 'prose',
      fields: { title: 'a', body: '<p>hi</p><script>alert(1)</script>' },
      validate: false,
    });
    expect(entry.fields.body).toBe('<p>hi</p>');
  });

  it('updateEntry sanitizes richText', () => {
    const entry = createEntry({
      contentType: 'prose',
      fields: { title: 'b', body: '<p>hi</p>' },
    });
    const updated = updateEntry(entry.id, {
      fields: { title: 'b', body: '<img src=x onerror=alert(1)><p>ok</p>' },
    });
    expect(updated.fields.body).toBe('<p>ok</p>');
  });
});

describe('renderPage escaping', () => {
  it('escapes the page title in the no-layout shell', () => {
    const page = createEntry({
      contentType: 'page',
      fields: { title: '</title><script>alert(1)</script>', body: [] },
      validate: false,
    });
    const html = renderPage(page, { site: { name: 'Test' } }, 'preview');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
  });
});

it('keeps line breaks in every text field, so that no import runs words together', () => {
  const types = new URL('../../../content-types/', import.meta.url);
  const without = [];
  const check = (fields, at) => {
    for (const [name, def] of Object.entries(fields || {})) {
      if (def.type === 'richText' && def.allowedTags && !def.allowedTags.includes('br')) without.push(`${at}.${name}`);
      check(def.fields || def.of?.fields, `${at}.${name}`);
    }
  };
  for (const entry of fs.readdirSync(types, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    check(JSON.parse(fs.readFileSync(new URL(`${entry.name}/schema.json`, types), 'utf-8')).fields, entry.name);
  }
  expect(without).toEqual([]);
});
