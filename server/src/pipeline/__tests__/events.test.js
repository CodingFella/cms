// The events block only asks LiveWhale for a widget, and always has its link.

import { expect, it } from 'vitest';
import driver from '../../../../content-types/events/driver.js';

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
