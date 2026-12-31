// Cards, stories and people have the same look, so its options are the same too.

import { expect, it } from 'vitest';
import { readFileSync } from 'fs';

const fieldsOf = (type) =>
  JSON.parse(readFileSync(new URL(`../../../../content-types/${type}/schema.json`, import.meta.url), 'utf8')).fields;

it.each(['story-list', 'people-list'])('gives %s the options of cards', (type) => {
  const cards = fieldsOf('cards');
  const { style, columns } = fieldsOf(type);
  // Its description differs, because some styles don't share their look yet.
  expect({ ...columns, description: '' }).toEqual({ ...cards.columns, description: '' });
  expect(style.default).toBe(cards.style.default);
  for (const look of ['boxed', 'framed']) {
    expect(style.values).toContain(look);
    expect(style.labels[look]).toBe(cards.style.labels[look]);
  }
});
