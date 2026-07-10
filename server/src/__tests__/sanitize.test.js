// server/src/__tests__/sanitize.test.js
//
// richText sanitization on save + HTML escaping in the page shell.
// Run: npx vitest run server/src/__tests__/sanitize.test.js

import { describe, it, beforeAll, expect } from 'vitest';

import fs from 'node:fs';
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

  it('leaves non-richText fields untouched', () => {
    const fields = { title: '<script>not html field</script>' };
    expect(sanitizeFields(RICH_SCHEMA, fields).title).toBe(fields.title);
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
