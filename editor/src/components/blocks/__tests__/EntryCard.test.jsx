// editor/src/components/blocks/__tests__/EntryCard.test.jsx

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import EntryCard from '@/components/blocks/EntryCard';

vi.mock('@/hooks/useApi', () => ({ useApi: () => vi.fn() }));

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function schemaFor(name) {
  const file = path.resolve(
    __dirname,
    '../../../../../content-types',
    name,
    'schema.json',
  );
  return JSON.parse(readFileSync(file, 'utf8'));
}

const entry = (fields) => ({
  id: 'ent_test',
  content_type_id: 'ct_test',
  status: 'approved',
  approved_revision_id: 'rev_1',
  latest_revision_id: 'rev_1',
  fields,
});

// Every block type the seed puts on a page, with the fields the seed gives it.
const SEEDED = {
  hero: {
    headline: { text: 'Welcome to My CMS', level: 'h1' },
    subhead: 'Build pages from blocks, approve them, and publish',
    buttonText: 'About Us',
    buttonUrl: '/about',
  },
  'rich-text-section': {
    body: '<p>This site is powered by a homegrown, AI-first headless CMS.</p>',
    maxWidth: 'narrow',
  },
  'cta-band': {
    headline: 'Want to know who builds this?',
    subhead: 'The people behind the project.',
    buttonText: 'Meet the team',
    buttonUrl: '/about/team',
    background: 'brand',
  },
  accordion: {
    allowMultipleOpen: false,
    items: [
      {
        heading: { text: 'What is this CMS?', level: 'h2' },
        body: '<p>A headless CMS built from scratch.</p>',
        openByDefault: true,
      },
    ],
  },
};

describe('EntryCard renders every seeded block type', () => {
  for (const [typeName, fields] of Object.entries(SEEDED)) {
    it(`renders a ${typeName}`, () => {
      const schema = schemaFor(typeName);
      expect(() =>
        render(
          <EntryCard
            entry={entry(fields)}
            schema={schema}
            name={schema.label}
            saveType="block"
            defaultExpanded
          />,
        ),
      ).not.toThrow();
    });

    it(`renders an empty ${typeName} (just added, no fields yet)`, () => {
      const schema = schemaFor(typeName);
      expect(() =>
        render(
          <EntryCard
            entry={entry({})}
            schema={schema}
            name={schema.label}
            saveType="block"
            defaultExpanded
          />,
        ),
      ).not.toThrow();
    });
  }

  it('shows the derived label in the header, with the type as a tag', () => {
    const { container } = render(
      <EntryCard
        entry={entry(SEEDED.hero)}
        schema={schemaFor('hero')}
        name="Hero Banner"
        saveType="block"
      />,
    );
    // The header heading is the derived label; the type name sits beside it.
    expect(container.textContent).toContain('Welcome to My CMS');
    expect(screen.getByText('Hero Banner')).toBeDefined();
  });

  it('hides the derived label while expanded, where its field is in view', () => {
    render(
      <EntryCard
        entry={entry(SEEDED.hero)}
        schema={schemaFor('hero')}
        name="Hero Banner"
        saveType="block"
        defaultExpanded
      />,
    );
    expect(screen.getByText('Hero Banner')).toBeDefined();
    expect(screen.queryByText('Welcome to My CMS')).toBeNull();
    expect(screen.getByDisplayValue('Welcome to My CMS')).toBeDefined();
  });

  // Layout blocks are visually indistinguishable from the page's own blocks
  // without this: they get a dashed border and a "Layout" note.
  it('marks a layout block with a dashed border and a Layout note', () => {
    const { container } = render(
      <EntryCard
        entry={entry(SEEDED.hero)}
        schema={schemaFor('hero')}
        name="Hero Banner"
        saveType="block"
        isPartOfLayout
      />,
    );
    expect(screen.getByText('Layout')).toBeDefined();
    expect(container.querySelector('.border-dashed')).not.toBeNull();
  });

  it('leaves a page block unmarked', () => {
    const { container } = render(
      <EntryCard
        entry={entry(SEEDED.hero)}
        schema={schemaFor('hero')}
        name="Hero Banner"
        saveType="block"
      />,
    );
    expect(screen.queryByText('Layout')).toBeNull();
    expect(container.querySelector('.border-dashed')).toBeNull();
  });

  it('falls back to the type name when there is nothing to label by', () => {
    render(
      <EntryCard
        entry={entry({})}
        schema={schemaFor('rich-text-section')}
        name="Rich Text Section"
        saveType="block"
      />,
    );
    expect(screen.getByText('Rich Text Section')).toBeDefined();
  });
});
