// The events block only asks LiveWhale for a widget, and always has its link.

import { readFileSync } from 'fs';
import Handlebars from 'handlebars';
import { beforeAll, expect, it } from 'vitest';
import driver from '../../../../content-types/events/driver.js';
import { registerHelpers } from '../helpers.js';
import { registerPartials } from '../partials.js';

const template = Handlebars.compile(
  readFileSync(new URL('../../../../content-types/events/template.hbs', import.meta.url), 'utf8'),
);
beforeAll(() => {
  registerHelpers();
  registerPartials();
});

const heading = { text: 'Upcoming Events', level: 'h3' };

it('makes the address that returns the events of a widget', () => {
  expect(driver({ eventsUrl: 'https://events.scu.edu/live/widget/616' }).widget).toBe(
    'https://events.scu.edu/live/widget/616?format=html',
  );
});

it.each([undefined, '', 'events', 'http://a.org/live/widget/1', 'https://a.org/live/widget/1/other', 'javascript:alert(1)'])(
  'has no widget for %s',
  (eventsUrl) => expect(driver({ eventsUrl }).widget).toBeNull(),
);

it('puts the names of events one level below its heading', () => {
  expect(driver({}).eventLevel).toBe('h3');
  expect(driver({ heading: { ...heading, level: 'h2' } }).eventLevel).toBe('h3');
  expect(driver({ heading }).eventLevel).toBe('h4');
  expect(driver({}).hasHeading).toBe(false);
});

it('keeps the number of events within its limits', () => {
  expect([undefined, 0, 6, 99].map((count) => driver({ count }).count)).toEqual([3, 1, 6, 12]);
});

it('leaves the number of events to the widget when all should show', () => {
  expect(driver({ showAll: true, count: 3 }).count).toBeNull();
  expect(driver({ showAll: false, count: 3 }).count).toBe(3);
});

it('shows cards unless a list is picked', () => {
  expect([undefined, 'cards', 'list'].map((style) => driver({ style }).style)).toEqual(['cards', 'cards', 'list']);
});

it.each(['cards', 'list'])('has an outlined button below %s, whatever its own style is called', (style) => {
  const html = template(driver({ style, linkLabel: 'All events', linkUrl: '/events' }));
  expect(html).toContain('<a class="btn btn-secondary" href="/events">All events</a>');
});
