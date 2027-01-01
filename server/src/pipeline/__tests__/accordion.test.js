// The shared accordion, as rendered: its "Allow multiple sections open at once"
// setting, and the one script that all accordions on a page share.

import { beforeAll, describe, expect, it } from 'vitest';
import Handlebars from 'handlebars';
import { registerHelpers } from '../helpers.js';
import { registerPartials } from '../partials.js';

beforeAll(() => {
  registerHelpers();
  registerPartials();
});

const items = [
  { heading: { level: 'h3', text: 'A' }, body: '<p>One</p>' },
  { heading: { level: 'h3', text: 'B' }, body: '<p>Two</p>', openByDefault: true },
];

/** Render a template as a block's would be. */
function render(source, data, id = 'ent_1') {
  const components = new Set();
  const html = Handlebars.compile(source)({ ...data, _context: { meta: { id }, components } });
  return { html, scripts: [...components], names: [...html.matchAll(/ name="([^"]*)"/g)].map((m) => m[1]) };
}

const accordion = (data, id) => render('{{> shared/accordion}}', data, id);

describe('accordion', () => {
  it('groups its sections so only one opens at a time, apart from other accordions', () => {
    expect(accordion({ items }).names).toEqual(['accordion-ent_1', 'accordion-ent_1']);
    expect(accordion({ items }, 'ent_2').names).toEqual(['accordion-ent_2', 'accordion-ent_2']);
  });

  it('leaves them ungrouped when several may be open', () => {
    expect(accordion({ items, allowMultipleOpen: true }).names).toEqual([]);
  });

  it('offers to expand all, with its script, only when several may be open', () => {
    const offer = (data) => {
      const { html, scripts } = accordion(data);
      return [html.includes('accordion-toggle'), scripts];
    };
    expect(offer({ items, allowMultipleOpen: true })).toEqual([true, ['accordion']]);
    expect(offer({ items })).toEqual([false, []]);
    expect(offer({ items: items.slice(1), allowMultipleOpen: true })).toEqual([false, []]);
  });

  it('has lines between its items, or a card for each', () => {
    const look = (data) => {
      const { html } = accordion({ items, ...data });
      return [html.match(/data-style="([^"]*)"/)[1], html.match(/class="accordion-item card"/g)?.length ?? 0];
    };
    expect(look({})).toEqual(['lines', 0]); // those saved before there were styles
    expect(look({ style: 'lines' })).toEqual(['lines', 0]);
    expect(look({ style: 'white' })).toEqual(['white', 2]);
    expect(look({ style: 'tinted' })).toEqual(['tinted', 2]);
  });

  it('can be used by any type, more than once', () => {
    const { html, names } = render(
      '{{> shared/accordion items=dates group="dates"}}{{> shared/accordion items=costs group="costs"}}',
      { dates: items, costs: items.slice(1) },
    );
    expect(names).toEqual(['accordion-ent_1-dates', 'accordion-ent_1-dates', 'accordion-ent_1-costs']);
    expect(html).toContain('<h3>B</h3>');
    expect(html.match(/ open>/g)).toHaveLength(2);
  });
});
