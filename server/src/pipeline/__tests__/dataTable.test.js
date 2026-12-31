// The shared table, as rendered: what screen readers go by.

import { beforeAll, expect, it } from 'vitest';
import fs from 'fs';
import Handlebars from 'handlebars';
import { DomUtils, parseDocument } from 'htmlparser2';
import driver from '../../../../content-types/data-table/driver.js';
import { registerHelpers } from '../helpers.js';
import { registerPartials } from '../partials.js';

const TEMPLATE = new URL('../../../../content-types/data-table/template.hbs', import.meta.url);

let render;
beforeAll(() => {
  registerHelpers();
  registerPartials();
  const template = Handlebars.compile(fs.readFileSync(TEMPLATE, 'utf8'));
  render = (fields) => parseDocument(template(driver(fields)));
});

const table = {
  columns: [{ text: '' }, { text: 'Units required', short: 'Units' }, { text: 'Term' }],
  rows: [['Arts', '175', 'Fall'], ['Engineering', '', ''], ['Civil <b>', '195', '']],
};
const all = (doc, name) => DomUtils.getElementsByTagName(name, doc);
const text = (node) => DomUtils.textContent(node).trim();

it('has a header for each column, row and group', () => {
  const doc = render({ title: 'Units', table });
  const scopes = all(doc, 'th').map((th) => [th.attribs.scope, text(th)]);
  expect(scopes).toEqual([
    ['col', 'Units required'],
    ['col', 'Term'],
    ['row', 'Arts'],
    ['rowgroup', 'Engineering'],
    ['row', 'Civil <b>'],
  ]);
  expect(all(doc, 'tbody')).toHaveLength(2);
  // The cell beside the names has nothing to say.
  expect(text(all(doc, 'td')[0])).toBe('');
});

it('names each value by the short name of its column, for the eye only', () => {
  const [, units] = all(render({ title: 'Units', table }), 'td');
  const [label, value] = all(units, 'span');
  expect([text(label), label.attribs['aria-hidden'], text(value)]).toEqual(['Units', 'true', '175']);
});

it('keeps a hidden title for screen readers', () => {
  const caption = (fields) => all(render({ title: 'Units', table, ...fields }), 'caption')[0];
  expect(caption({}).attribs.class).not.toContain('sr-only');
  expect(caption({ showTitle: false }).attribs.class).toBe('sr-only');
  expect(text(caption({ showTitle: false }))).toBe('Units');
});

it('shows nothing without rows', () => {
  expect(all(render({ title: 'Units' }), 'table')).toEqual([]);
  expect(all(render({ title: 'Units', table: { columns: [{ text: 'A' }], rows: [['']] } }), 'table')).toEqual([]);
});
