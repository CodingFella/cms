// server/src/__tests__/validation.test.js

import { describe, it, beforeAll, afterAll, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initDatabase } from '../db/index.js';
import { loadAllTypes } from '../types/loader.js';
import { createEntry } from '../models/entries.js';
import { validateFields, ValidationError } from '../validation.js';
import { getType } from '../types/registry.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../../../');
const TEST_DB = '../data/test-validation.db';

beforeAll(async () => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
  initDatabase(TEST_DB);
  await loadAllTypes(path.join(PROJECT_ROOT, 'content-types'));
});

afterAll(() => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
});

describe('validateFields', () => {
  it('accepts only known backgrounds in a composition', () => {
    const { schema } = getType('page');
    const errorsWith = (background) =>
      validateFields(schema, {
        title: 'Page',
        body: [{ row: [{ blockId: 'ent_1', span: 12 }], ...(background && { background }) }],
      }).errors;

    expect(errorsWith()).toEqual({});
    expect(errorsWith('light')).toEqual({});
    expect(Object.keys(errorsWith('purple'))).toHaveLength(1);
  });

  it('passes when all required fields are present', () => {
    const schema = getType('hero').schema;
    const { valid, errors } = validateFields(schema, { headline: 'Hello' });

    expect(valid).toBe(true);
    expect(Object.keys(errors).length).toBe(0);
  });

  it('fails when a required field is missing', () => {
    const schema = getType('hero').schema;
    const { valid, errors } = validateFields(schema, {});

    expect(valid).toBe(false);
    expect(errors.headline).toBeDefined();
  });

  it('fails when a required field is empty string', () => {
    const schema = getType('hero').schema;
    const { valid, errors } = validateFields(schema, { headline: '' });

    expect(valid).toBe(false);
    expect(errors.headline).toBeDefined();
  });

  it('fails when text exceeds maxLength', () => {
    const schema = getType('hero').schema;
    const { valid, errors } = validateFields(schema, {
      headline: { text: 'Fine', level: 'h1' },
      subhead: 'a'.repeat(201), // hero.subhead maxLength is 200
    });

    expect(valid).toBe(false);
    expect(errors.subhead).toBeDefined();
  });

  it('fails when enum value is invalid', () => {
    const schema = getType('cta-band').schema;
    const { valid, errors } = validateFields(schema, { headline: 'Apply', background: 'huge' });

    expect(valid).toBe(false);
    expect(errors.background).toBeDefined();
  });

  it('passes with valid enum values', () => {
    const schema = getType('cta-band').schema;
    const { valid } = validateFields(schema, { headline: 'Apply', background: 'dark' });

    expect(valid).toBe(true);
  });

  it('fails when number field receives a string', () => {
    const schema = {
      fields: {
        count: { type: 'number', required: true },
      },
    };
    const { valid, errors } = validateFields(schema, { count: 'five' });

    expect(valid).toBe(false);
    expect(errors.count).toBeDefined();
  });

  it('fails when boolean field receives a string', () => {
    const schema = {
      fields: {
        enabled: { type: 'boolean', required: true },
      },
    };
    const { valid, errors } = validateFields(schema, { enabled: 'true' });

    expect(valid).toBe(false);
    expect(errors.enabled).toBeDefined();
  });

  it('passes when optional fields are omitted', () => {
    const schema = getType('hero').schema;
    const { valid } = validateFields(schema, { headline: 'Just the headline' });

    expect(valid).toBe(true);
  });

  it('passes a valid heading object', () => {
    const schema = getType('hero').schema;
    const { valid } = validateFields(schema, {
      headline: { text: 'Hi', level: 'h2' },
    });

    expect(valid).toBe(true);
  });

  it('fails when heading level is not allowed', () => {
    const schema = getType('hero').schema;
    const { valid, errors } = validateFields(schema, {
      headline: { text: 'Hi', level: 'h6' },
    });

    expect(valid).toBe(false);
    expect(errors.headline).toBeDefined();
  });

  it('fails when required heading has empty text', () => {
    const schema = getType('hero').schema;
    const { valid, errors } = validateFields(schema, {
      headline: { text: '', level: 'h1' },
    });

    expect(valid).toBe(false);
    expect(errors.headline).toBeDefined();
  });
});

describe('validateFields — list fields', () => {
  const validItem = () => ({
    heading: { text: 'What is this?', level: 'h2' },
    body: [{ text: '<p>An answer.</p>' }],
    openByDefault: false,
  });

  it('passes a well-formed list', () => {
    const schema = getType('accordion').schema;
    const { valid } = validateFields(schema, { items: [validItem()] });

    expect(valid).toBe(true);
  });

  it('fails when a list has fewer than minItems', () => {
    const schema = getType('accordion').schema;
    const { valid, errors } = validateFields(schema, { items: [] });

    expect(valid).toBe(false);
    expect(errors.items).toBe('Must have at least 1 item');
  });

  it.each([undefined, null, '', []])('fails when a list with minItems is %j', (items) => {
    const list = { type: 'list', of: { type: 'object', fields: {} } };
    expect(validateFields({ fields: { items: { ...list, minItems: 3 } } }, { items }).errors).toEqual({
      items: 'Must have at least 3 items',
    });
    expect(validateFields({ fields: { items: list } }, { items }).valid).toBe(true);
  });

  it('fails when a list exceeds maxItems', () => {
    const schema = getType('stats').schema;
    const items = Array.from({ length: 13 }, () => ({ number: '1', label: 'One' }));
    const { valid, errors } = validateFields(schema, { items });

    expect(valid).toBe(false);
    expect(errors.items).toBe('Must have at most 12 items');
  });

  it('validates each item against `of`, keyed by dotted path', () => {
    const schema = getType('accordion').schema;
    const items = [validItem(), { ...validItem(), heading: { text: '', level: 'h2' } }];
    const { valid, errors } = validateFields(schema, { items });

    expect(valid).toBe(false);
    expect(errors['items.1.heading']).toBe('Required field is missing');
    expect(errors['items.0.heading']).toBeUndefined();
  });

  it('reports a bad heading level inside a list item', () => {
    const schema = getType('accordion').schema;
    const items = [{ ...validItem(), heading: { text: 'Hi', level: 'h1' } }];
    const { valid, errors } = validateFields(schema, { items });

    expect(valid).toBe(false);
    expect(errors['items.0.heading']).toMatch(/Level must be one of/);
  });

  it('reports a wrong-typed sub-field inside a list item', () => {
    const schema = getType('accordion').schema;
    const items = [{ ...validItem(), openByDefault: 'yes' }];
    const { valid, errors } = validateFields(schema, { items });

    expect(valid).toBe(false);
    expect(errors['items.0.openByDefault']).toBe('Must be a boolean');
  });

  it('fails when a list item is not an object', () => {
    const schema = getType('accordion').schema;
    const { valid, errors } = validateFields(schema, { items: ['nope'] });

    expect(valid).toBe(false);
    expect(errors['items.0']).toBe('Must be an object');
  });

  it('fails when a list field is not an array', () => {
    const schema = getType('accordion').schema;
    const { valid, errors } = validateFields(schema, { items: 'nope' });

    expect(valid).toBe(false);
    expect(errors.items).toBe('Must be an array');
  });
});

describe('url fields', () => {
  const errorFor = (value, def) =>
    validateFields({ fields: { url: { type: 'url', ...def } } }, { url: value }).errors.url;

  it.each(['/', '/about?a=1#b', '#fees', 'https://scu.edu', 'mailto:a@scu.edu', 'tel:+1408', ''])(
    'accepts %j',
    (value) => expect(errorFor(value)).toBeUndefined(),
  );

  it.each(['about', 'scu.edu', 'javascript:alert(1)', '/two words', 5])('refuses %j', (value) =>
    expect(errorFor(value)).toMatch(/^Choose a page/),
  );

  it('also checks the pattern of the field', () => {
    const def = { pattern: '^https://', patternError: 'Only https' };
    expect(errorFor('/about', def)).toBe('Only https');
  });
});

describe('createEntry validation', () => {
  it('throws ValidationError when required field is missing', () => {
    expect(() => {
      createEntry({ contentType: 'hero', fields: {} });
    }).toThrow(ValidationError);
  });

  it('ValidationError contains field-level errors', () => {
    try {
      createEntry({ contentType: 'hero', fields: {} });
    } catch (err) {
      expect(err).toBeInstanceOf(ValidationError);
      expect(err.fieldErrors.headline).toBeDefined();
    }
  });

  it('page without title throws ValidationError', () => {
    expect(() => {
      createEntry({ contentType: 'page', fields: {} });
    }).toThrow(ValidationError);
  });
});
