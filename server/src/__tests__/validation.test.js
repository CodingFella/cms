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
    const schema = getType('accordion').schema;
    const longTitle = 'a'.repeat(121);
    const { valid, errors } = validateFields(schema, {
      title: longTitle,
      items: [],
    });

    expect(valid).toBe(false);
    expect(errors.title).toBeDefined();
  });

  it('fails when enum value is invalid', () => {
    const schema = getType('container').schema;
    const { valid, errors } = validateFields(schema, {
      padding: 'huge',
      background: 'none',
      maxWidth: 'full',
      grid: [],
    });

    expect(valid).toBe(false);
    expect(errors.padding).toBeDefined();
  });

  it('passes with valid enum values', () => {
    const schema = getType('container').schema;
    const { valid } = validateFields(schema, {
      padding: 'large',
      background: 'dark',
      maxWidth: 'wide',
      grid: [],
    });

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
