// The accordion's "Allow multiple sections open at once" setting, as rendered,
// and the one script that all accordions on a page share.

import { beforeAll, describe, expect, it } from 'vitest';
import path from 'path';
import { fileURLToPath } from 'url';
import driver from '../../../../content-types/accordion/driver.js';
import { readFileSync } from 'fs';
import Handlebars from 'handlebars';

const dir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../content-types/accordion',
);
let template;
beforeAll(() => {
  const handlebars = Handlebars.create();
  handlebars.registerHelper('renderHeading', (heading) => heading.text);
  template = handlebars.compile(readFileSync(path.join(dir, 'template.hbs'), 'utf8'));
});

const items = [{ heading: { text: 'A' } }, { heading: { text: 'B' } }];
const names = (id, allowMultipleOpen) =>
  [...template(driver({ items, allowMultipleOpen }, { meta: { id } })).matchAll(/ name="([^"]*)"/g)]
    .map((match) => match[1]);

describe('accordion', () => {
  it('groups its sections so only one opens at a time, apart from other accordions', () => {
    expect(names('ent_1', false)).toEqual(['accordion-ent_1', 'accordion-ent_1']);
    expect(names('ent_2', undefined)).toEqual(['accordion-ent_2', 'accordion-ent_2']);
  });

  it('leaves them ungrouped when several may be open', () => {
    expect(names('ent_1', true)).toEqual([]);
  });

  it('offers to expand all only when several may be open', () => {
    const hasButton = (list, allowMultipleOpen) =>
      template(driver({ items: list, allowMultipleOpen }, { meta: { id: 'ent_1' } }))
        .includes('accordion-toggle');
    expect(hasButton(items, true)).toBe(true);
    expect(hasButton(items, false)).toBe(false);
    expect(hasButton(items.slice(1), true)).toBe(false);
  });
});
