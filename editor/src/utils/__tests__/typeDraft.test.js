import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  draftFromType,
  emptyDraft,
  errorsById,
  findFieldErrors,
  labelForPath,
  newField,
  toFieldKey,
  toSchema,
  toTypeName,
} from '@/utils/typeDraft';
import { snippetFor, starterGuide, starterTemplate, templateUses } from '@/utils/typeStarter';

const CONTENT_TYPES = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../content-types',
);

const field = (key, type, def = {}, items) => ({
  id: key,
  key,
  def: { type, label: key, ...def },
  ...(items && { items }),
});

describe('names made from labels', () => {
  it.each([
    ['Call to Action', 'call-to-action', 'callToAction'],
    ["  What's  new? ", 'whats-new', 'whatsNew'],
    ['Café menu', 'cafe-menu', 'cafeMenu'],
    ['3 Columns', 'columns', 'columns'],
    ['URL', 'url', 'url'],
    ['!!', '', ''],
  ])('%j', (label, typeName, key) => {
    expect(toTypeName(label)).toBe(typeName);
    expect(toFieldKey(label)).toBe(key);
  });

  it('numbers a key that is taken', () => {
    expect(toFieldKey('Name', ['name', 'name2'])).toBe('name3');
  });
});

describe('schema round trip', () => {
  const names = readdirSync(CONTENT_TYPES).filter((n) =>
    existsSync(path.join(CONTENT_TYPES, n, 'template.hbs')),
  );
  it.each(names)('keeps %s exactly', (name) => {
    const schema = JSON.parse(readFileSync(path.join(CONTENT_TYPES, name, 'schema.json'), 'utf8'));
    const draft = draftFromType({ name, schema, usage: [], template: '', guide: '' });
    const out = toSchema(draft);
    expect(out.fields).toEqual(schema.fields);
    expect(Object.keys(out.fields)).toEqual(Object.keys(schema.fields));
    expect(out.display.title).toEqual(schema.display.title);
  });
});

describe('field errors', () => {
  it('catches keys that would overwrite each other', () => {
    const fields = [field('a', 'text'), { ...field('a', 'text'), id: 'second' }];
    expect(findFieldErrors(fields)).toEqual({ second: expect.stringContaining('"a"') });
  });

  it('reports a missing label, also inside a list', () => {
    const inner = newField('text');
    const list = field('items', 'list', {}, [inner]);
    const errors = findFieldErrors([list]);
    expect(errors[inner.id]).toBe('Give the field a label');
    expect(errors.items).toBeTruthy();
  });

  it('places server messages on the right field', () => {
    const list = field('items', 'list', {}, [field('heading', 'heading')]);
    const errors = errorsById([list], { 'fields.items.heading': 'Bad' });
    expect(errors.heading).toBe('Bad');
    expect(errors.items).toBeTruthy();
  });
});

describe('starter files', () => {
  it('leaves only sanitized or escaped output unescaped', () => {
    const template = starterTemplate('quote', [
      field('title', 'heading'),
      field('body', 'richText'),
      field('author', 'text'),
      field('size', 'enum'),
      field('wide', 'boolean'),
      field('items', 'list', {}, [field('note', 'longText'), field('text', 'richText')]),
    ]);
    expect(template.match(/\{\{\{.*?\}\}\}/g)).toEqual([
      '{{{renderHeading title}}}',
      '{{{body}}}',
      '{{{text}}}',
    ]);
    expect(template).toContain('<section class="quote" data-size="{{size}}"{{#if wide}} data-wide{{/if}}>');
    expect(template).toContain('<p class="quote-author">{{author}}</p>');
  });

  it('works with nothing filled in', () => {
    const draft = emptyDraft();
    expect(starterTemplate(draft.name, draft.fields)).toBe('<section class="block">\n</section>\n');
    expect(starterGuide('', '', [])).toContain('## Purpose');
  });

  it('finds whether a template uses a field', () => {
    expect(templateUses('{{#if a}}<b>{{ subhead }}</b>{{/if}}', 'subhead')).toBe(true);
    expect(templateUses('<p class="subhead">{{subheadline}}</p>', 'subhead')).toBe(false);
    expect(templateUses(snippetFor(field('body', 'composition')), 'body')).toBe(true);
  });
});

it('labels a nested path', () => {
  const schema = {
    fields: { items: { label: 'Items', of: { fields: { heading: { label: 'Heading' } } } } },
  };
  expect(labelForPath(schema, 'items.heading')).toBe('Items: Heading');
  expect(labelForPath(schema, 'gone')).toBe('gone');
});
