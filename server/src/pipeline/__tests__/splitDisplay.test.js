// The Split Display block: sides, links and styles.

import { expect, it } from 'vitest';
import driver from '../../../../content-types/split-display/driver.js';

const itemsOf = (...items) => driver({ items }).items;

it('puts the photo on the other side each time', () => {
  expect(itemsOf({}, {}, {}).map(({ isPhotoRight }) => isPhotoRight)).toEqual([false, true, false]);
});

it('shows a link only with both a label and an address', () => {
  const links = itemsOf({ linkLabel: 'About', linkUrl: '/about' }, { linkLabel: 'About' }, { linkUrl: '/about' });
  expect(links.map(({ hasLink }) => hasLink)).toEqual([true, false, false]);
});

it('gives a link the style that the editor shows when none is chosen', () => {
  expect(itemsOf({}, { linkStyle: 'primary' }).map(({ linkClass }) => linkClass)).toEqual(['btn btn-tertiary', 'btn']);
});

it('has white panels without a choice', () => {
  expect(driver({}).isPlain).toBe(false);
  expect(driver({ style: 'plain' }).isPlain).toBe(true);
});
