// Cards, stories and people have the same look, so its options are the same too.

import { expect, it } from 'vitest';
import { readFileSync } from 'fs';

const fieldsOf = (type) =>
  JSON.parse(readFileSync(new URL(`../../../../content-types/${type}/schema.json`, import.meta.url), 'utf8')).fields;

it.each(['story-list', 'people-list'])('gives %s the options of cards', (type) => {
  const cards = fieldsOf('cards');
  const { style, columns, photoSize } = fieldsOf(type);
  expect(photoSize).toEqual(cards.photoSize);
  // The descriptions differ, because people also have round portraits.
  expect({ ...columns, description: '' }).toEqual({ ...cards.columns, description: '' });
  expect(style.default).toBe(cards.style.default);
  for (const look of ['boxed', 'framed', 'beside']) {
    expect(style.values).toContain(look);
    // That of people also says that there are contact details.
    expect(style.labels[look]).toContain(cards.style.labels[look]);
  }
});
