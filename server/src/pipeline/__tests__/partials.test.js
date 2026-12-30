// The HTML that several content types share, in templates/shared/partials/.

import { beforeAll, expect, it } from 'vitest';
import Handlebars from 'handlebars';
import { registerHelpers } from '../helpers.js';
import { registerPartials } from '../partials.js';

beforeAll(() => {
  registerHelpers();
  registerPartials();
});

const render = (template, data = {}) =>
  Handlebars.compile(template)(data).replace(/\s+/g, ' ').replace(/> </g, '><').trim();

it('shows a button only with both a label and an address', () => {
  const button = (data) => render('{{> shared/button}}', data);
  expect(button({ label: 'Visit', url: '/visit' })).toBe('<a class="btn btn-primary" href="/visit">Visit</a>');
  expect(button({ label: 'Visit' })).toBe('');
  expect(button({ url: '/visit' })).toBe('');
});

it('uses the fallback only for a button without a style', () => {
  const button = (style) => render('{{> shared/button label="A" url="/a" fallback="tertiary"}}', { style });
  expect(button()).toContain('class="btn btn-tertiary"');
  expect(button('secondary')).toContain('class="btn btn-secondary"');
});

it('leaves half-filled buttons out of a list, and the list when none are left', () => {
  const list = (items) =>
    render('{{> shared/button-list items=items class="row" itemClass="item" buttonClass="wide" fallback="secondary"}}', { items });
  expect(list([{ label: 'A', url: '' }, { label: 'B', url: '/b' }])).toBe(
    '<ul class="row"><li class="item"><a class="btn btn-secondary wide" href="/b">B</a></li></ul>',
  );
  expect(list([{ label: 'A' }])).toBe('');
  expect(list(undefined)).toBe('');
});

it('links only topics that have a page', () => {
  const html = render('{{> shared/topics}}', { id: 'ent_1', topics: [{ name: 'Law', url: '/law' }, { name: 'Ethics' }] });
  expect(html).toContain('<li><a href="/law">Law</a></li><li>Ethics</li>');
  expect(html).toContain('aria-labelledby="topics-ent_1"');
  expect(render('{{> shared/topics}}', { topics: [] })).toBe('');
});

it('has the menu items of the header in a popover that its button opens', () => {
  const html = render(
    '{{#> shared/header-menu menuId="m1" menuLabel="Primary"}}{{#each links}}<li>{{label}}</li>{{/each}}{{/shared/header-menu}}',
    { links: [{ label: 'About' }] },
  );
  expect(html).toContain('popovertarget="m1">Menu</button>');
  expect(html).toMatch(/<nav [^>]*id="m1" popover aria-label="Primary">/);
  expect(html).toContain('<ul class="menu"><li>About</li></ul>');
  expect(html).not.toContain('role="search"');
});

it('puts each record of a list in the given item, but only links in the style for that', () => {
  const list = (data) =>
    render('{{#> shared/record-list class="a-list" empty="Nothing"}}<li>{{title}} {{@root.level}}</li>{{/shared/record-list}}', {
      id: 'blk_1',
      level: 'h3',
      ...data,
    });
  const items = [{ title: 'A', url: '/a' }];
  expect(list({ items })).toContain('<li>A h3</li></ul>');
  expect(list({ items, isLinks: true })).toContain('<li><a href="/a">A</a></li></ul>');
  expect(list({ items: [], isEmptyPreview: true })).toBe('<p class="record-list page-gutter">Nothing</p>');
  expect(list({ items: [] })).toBe('');
});

it('shows a pager only for a list with several pages', () => {
  const pager = (pages) => render('{{> shared/pager name="News"}}', { pages });
  expect(pager(null)).toBe('');
  const html = pager({ current: 1, last: 3, next: '?page=2' });
  expect(html).toContain('aria-label="Pages of News"');
  expect(html).toContain('Page 1 of 3');
  expect(html).not.toContain('Previous');
});
