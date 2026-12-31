// Cards, stories and people have the same look, so its options are the same too.

import { expect, it } from 'vitest';
import { readFileSync } from 'fs';

const fieldsOf = (type) =>
  JSON.parse(readFileSync(new URL(`../../../../content-types/${type}/schema.json`, import.meta.url), 'utf8')).fields;

const LABELS = {
  boxed: 'Boxed',
  framed: 'No box, photos with a thin frame',
  beside: 'No box, photo beside the text',
  round: 'No box, round photo beside the text',
  tile: 'Colored tiles, photo and title only',
  links: 'Titles or names only',
};

// A block only offers a style that its content always suits.
it.each([
  ['cards', ['links']], // a list of links belongs in the text
  ['story-list', ['round', 'tile']], // their photos are scenes, and some have none
  ['people-list', ['tile']], // some have no page to link to
])('gives %s the same styles, but for its exceptions', (type, exceptions) => {
  const { style, columns, photoSize } = fieldsOf(type);
  const labels = Object.fromEntries(Object.entries(LABELS).filter(([look]) => !exceptions.includes(look)));
  expect(style).toMatchObject({ values: Object.keys(labels), labels, default: 'boxed' });
  expect({ columns, photoSize }).toEqual({ columns: fieldsOf('cards').columns, photoSize: fieldsOf('cards').photoSize });
});
