// The HTML that several content types share, in templates/shared/partials/.

import { beforeAll, expect, it } from 'vitest';
import fs from 'fs';
import Handlebars from 'handlebars';
import { registerHelpers } from '../helpers.js';
import { PARTIALS_DIR, registerPartials } from '../partials.js';

beforeAll(() => {
  registerHelpers();
  registerPartials();
});

const render = (template, data = {}) =>
  Handlebars.compile(template)(data).replace(/\s+/g, ' ').replace(/> </g, '><').trim();

it('prints nothing of the comment at the top, which ends early at an example in {{! }}', () => {
  for (const file of fs.readdirSync(PARTIALS_DIR)) {
    const { body } = Handlebars.parse(fs.readFileSync(`${PARTIALS_DIR}/${file}`, 'utf-8'));
    const next = body[body.findIndex(({ type }) => type === 'CommentStatement') + 1];
    if (next?.type === 'ContentStatement') expect(next.value.trim(), file).toMatch(/^(<|$)/);
  }
});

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

it('puts items in boxes, and leaves out what they lack', () => {
  const grid = (items, options = '') => render(`{{> shared/item-grid items=items look="boxed" columns="2" ${options}}}`, { items });
  const html = grid([
    { title: 'A <b>', level: 'h3', url: '/a', label: 'Law', date: '2026-01-05', lines: ['Dean'], email: 'a@x.test', phone: '555-0100', text: 'One\nTwo' },
    { title: 'B', level: 'h3', html: '<p>Hi</p>' },
  ]);
  expect(html).toContain('data-columns="2"');
  expect(html).toMatch(/<p class="text-sm">Law<\/p><h3 [^>]*><a [^>]*href="\/a">A &lt;b&gt;<\/a><\/h3>/);
  expect(html).toContain('January 5, 2026');
  expect(html).toMatch(/<p>Dean<\/p><p><a [^>]*href="mailto:a@x.test">a@x.test<\/a><\/p><p>555-0100<\/p>/);
  expect(html).toMatch(/<h3 [^>]*><span [^>]*>B<\/span><\/h3><div class="rich-text rich-text-card"><p>Hi<\/p>/);
  expect(html).not.toContain('<img');
  expect(grid([{ url: '/a' }])).not.toContain('<a');
  expect(grid([{ title: 'A', level: 'h3' }], 'noPhoto="/none.webp"')).toMatch(/<img class="item-photo" src="\/none.webp" alt=""/);
});

it('shows only the titles in the look for links', () => {
  const items = [{ title: 'A', url: '/a', text: 'One' }, { title: 'B', text: 'Two' }];
  const html = render('{{> shared/item-grid items=items look="links" columns="1"}}', { items });
  expect(html).toMatch(/<li><a href="\/a">A<\/a><\/li>\s*<li>B<\/li>/);
  expect(html).not.toMatch(/One|Two/);
});

it('loads photos no larger than their place in the grid', () => {
  const sizes = (columns) => render('{{photoSizes columns}}', { columns });
  expect(sizes('1')).toBe('100vw');
  expect(sizes('2')).toBe('(min-width: 36rem) 50vw, 100vw');
  expect(render('{{photoSizes "1" "beside" "large"}}')).toBe('(min-width: 36rem) 18rem, 35vw');
  expect(sizes('4')).toBe('(min-width: 62rem) 25vw, (min-width: 36rem) 50vw, 100vw');
});

it('shows a pager only for a list with several pages', () => {
  const pager = (pages) => render('{{> shared/pager name="News"}}', { pages });
  expect(pager(null)).toBe('');
  const html = pager({ current: 1, last: 3, next: '?page=2' });
  expect(html).toContain('aria-label="Pages of News"');
  expect(html).toContain('Page 1 of 3');
  expect(html).not.toContain('Previous');
});
