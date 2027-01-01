import { describe, expect, it } from 'vitest';
import {
  findHeading,
  headingErrors,
  headingsOf,
  headingText,
  refreshHeadingLinks,
  toHeadingLink,
} from '../headings.js';

const text = { fields: { body: { type: 'richText' } } };
const cards = {
  fields: {
    heading: { type: 'heading' },
    items: { type: 'list', of: { type: 'object', fields: { heading: { type: 'heading' } } } },
  },
};
const withContent = { fields: { body: { type: 'content', allowedTypes: ['cards'] } } };
const banner = {
  fields: {
    links: { type: 'list', of: { type: 'object', fields: { url: { type: 'url', headings: true } } } },
  },
};
const schemaOf = (name) => ({ cards })[name];
const textBlock = (id, body) => ({ id, schema: text, fields: { body } });
const read = (...blocks) => headingsOf(blocks, schemaOf);

describe('headingsOf', () => {
  it('finds headings in text, heading fields, lists and content, but no h1', () => {
    const fields = {
      heading: { level: 'h1', text: 'Top' },
      items: [{ heading: { level: 'h3', text: ' One ' } }, {}, { heading: { level: 'h3', text: '' } }],
    };
    const found = read(
      textBlock('a', '<h2 class="x">Q&amp;A <em>here</em></h2><p>-</p><h3>Two<br>lines</h3><h2></h2>'),
      { id: 'b', schema: cards, fields },
      { id: 'c', schema: withContent, fields: { body: [{ text: '<h4>In</h4>' }, { type: 'cards', fields }] } },
    );
    expect(found.map(({ block, index, count, text: t, level }) => [block, index, count, t, level])).toEqual([
      ['a', 0, 2, 'Q&A here', 2],
      ['a', 1, 2, 'Two lines', 3],
      ['b', 0, 1, 'One', 3],
      ['c', 0, 2, 'In', 4],
      ['c', 1, 2, 'One', 3],
    ]);
  });

  it('reads entities as visitors do', () => {
    expect(headingText('It&#x27;s &lt;5&gt; &#8211; ok&nbsp;now')).toBe("It's <5> – ok now");
  });
});

describe('findHeading', () => {
  const linkTo = (headings, name) => toHeadingLink(headings.find((h) => h.text === name));
  const link = linkTo(read(textBlock('a', '<h2>One</h2><h2>Two</h2>')), 'Two');
  const now = (...blocks) => findHeading(link, read(...blocks))?.text;

  it('follows it when it gets another text', () => {
    expect(now(textBlock('a', '<h2>One</h2><h2>Second</h2>'))).toBe('Second');
  });

  it('follows it to another place in the block, or to another block', () => {
    expect(now(textBlock('a', '<h2>Two</h2><h2>One</h2>'))).toBe('Two');
    expect(now(textBlock('a', '<h2>One</h2>'), textBlock('b', '<h3>Two</h3>'))).toBe('Two');
  });

  it('never takes another heading for one that is gone', () => {
    expect(now(textBlock('a', '<h2>One</h2>'))).toBeUndefined();
    expect(now(textBlock('a', '<h2>One</h2><h2>Three</h2><h2>Four</h2>'))).toBeUndefined();
    expect(now(textBlock('b', '<h2>Two</h2>'), textBlock('c', '<h2>Two</h2>'))).toBeUndefined();
  });

  it('tells those with the same text apart', () => {
    const same = read(textBlock('a', '<h2>More</h2><h2>-</h2><h2>More</h2>'));
    expect(findHeading(toHeadingLink(same[2]), same).index).toBe(2);
  });
});

it('reports and refreshes the links of a block', () => {
  const [one, two] = read(textBlock('a', '<h2>One</h2><h2>Two</h2>')).map(toHeadingLink);
  const fields = { links: [{ url: one }, { url: two }, { url: '/page' }, {}] };
  const renamed = read(textBlock('a', '<h2>One</h2><h2>Second</h2>'));
  expect(headingErrors(banner, fields, renamed)).toEqual({});
  expect(refreshHeadingLinks(banner, fields, renamed).links[1].url.text).toBe('Second');
  expect(refreshHeadingLinks(banner, fields, read(textBlock('a', '<h2>One</h2><h2>Two</h2>')))).toBe(fields);
  expect(Object.keys(headingErrors(banner, fields, read(textBlock('a', '<h2>One</h2>'))))).toEqual([
    'links.1.url',
  ]);
});
