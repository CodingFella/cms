// editor/src/utils/__tests__/displayTitle.test.js

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDisplayTitle } from '@/utils/displayTitle';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Load a real content type schema so the tests track the shipped config. */
function schemaFor(name) {
  const file = path.resolve(__dirname, '../../../../content-types', name, 'schema.json');
  return JSON.parse(readFileSync(file, 'utf8'));
}

describe('getDisplayTitle', () => {
  it('reads a plain text field', () => {
    const schema = { display: { title: ['headline'] } };
    expect(getDisplayTitle(schema, { headline: 'Meet the team' })).toBe('Meet the team');
  });

  it('unwraps a heading field object', () => {
    const schema = { display: { title: ['headline'] } };
    const fields = { headline: { level: 'h1', text: 'About Us' } };
    expect(getDisplayTitle(schema, fields)).toBe('About Us');
  });

  it('accepts a bare string for display.title', () => {
    expect(getDisplayTitle({ display: { title: 'name' } }, { name: 'Main' })).toBe('Main');
  });

  it('falls through the chain to the first non-empty field', () => {
    const schema = { display: { title: ['label', 'headline'] } };
    expect(getDisplayTitle(schema, { label: '', headline: 'Fallback' })).toBe('Fallback');
    expect(getDisplayTitle(schema, { label: '   ', headline: 'Fallback' })).toBe('Fallback');
    expect(getDisplayTitle(schema, { label: 'Chosen', headline: 'Fallback' })).toBe('Chosen');
  });

  it('walks a dotted path with a list index', () => {
    const schema = { display: { title: ['items.0.heading'] } };
    const fields = { items: [{ heading: { level: 'h2', text: 'What is this?' } }] };
    expect(getDisplayTitle(schema, fields)).toBe('What is this?');
  });

  it('strips tags and entities from richText', () => {
    const schema = { display: { title: ['body'] } };
    const fields = { body: '<p>Terms &amp; <strong>conditions</strong></p>' };
    expect(getDisplayTitle(schema, fields)).toBe('Terms & conditions');
  });

  it('truncates long labels', () => {
    const schema = { display: { title: ['body'] } };
    const label = getDisplayTitle(schema, { body: 'a'.repeat(200) });
    expect(label).toHaveLength(80);
    expect(label.endsWith('…')).toBe(true);
  });

  it('returns empty string when nothing has content', () => {
    const schema = { display: { title: ['headline'] } };
    expect(getDisplayTitle(schema, {})).toBe('');
    expect(getDisplayTitle(schema, { headline: { level: 'h1', text: '' } })).toBe('');
    expect(getDisplayTitle(schema, null)).toBe('');
    expect(getDisplayTitle(undefined, {})).toBe('');
  });

  it('does not walk into a missing path', () => {
    const schema = { display: { title: ['items.0.heading'] } };
    expect(getDisplayTitle(schema, { items: [] })).toBe('');
    expect(getDisplayTitle(schema, {})).toBe('');
  });

  describe('against the shipped content types', () => {
    it('labels a hero by its headline', () => {
      const fields = { headline: { level: 'h1', text: 'Built for the trail ahead' } };
      expect(getDisplayTitle(schemaFor('hero'), fields)).toBe('Built for the trail ahead');
    });

    it('labels an accordion by its first item heading', () => {
      const fields = {
        items: [
          { heading: { level: 'h2', text: 'How long does shipping take?' } },
          { heading: { level: 'h2', text: 'Do you ship overseas?' } },
        ],
      };
      expect(getDisplayTitle(schemaFor('accordion'), fields)).toBe(
        'How long does shipping take?',
      );
    });

    it('labels a rich text section by its body prose', () => {
      const fields = { body: '<h2>Our mission</h2><p>We make things.</p>' };
      expect(getDisplayTitle(schemaFor('rich-text-section'), fields)).toBe(
        'Our mission We make things.',
      );
    });

    it('labels a container by its editor label', () => {
      expect(getDisplayTitle(schemaFor('container'), { label: 'Feature row' })).toBe(
        'Feature row',
      );
    });

    it('labels a page by its title', () => {
      expect(getDisplayTitle(schemaFor('page'), { title: 'About' })).toBe('About');
    });
  });
});
