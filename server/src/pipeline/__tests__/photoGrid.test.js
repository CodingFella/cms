// The rows of the Photo Grid block: photos in a row get the same height, uncut.

import { expect, it } from 'vitest';
import driver from '../../../../content-types/photo-grid/driver.js';

const sizes = { wide: [1500, 1000], tall: [1000, 1500], small: [300, 200] };
const loadImage = (id) => (sizes[id] ? { width: sizes[id][0], height: sizes[id][1] } : null);
const rows = (images, columns) =>
  driver({ items: images.map((image) => ({ image })), columns }, { loadImage }).rows;
const counts = (...args) => rows(...args).map(({ photos }) => photos.length);
const many = (n) => Array(n).fill('wide');

it('puts two or four photos in rows of two, and others in rows of three', () => {
  expect([2, 3, 4, 5, 6].map((n) => counts(many(n)))).toEqual([[2], [3], [2, 2], [3, 2], [3, 3]]);
  expect(counts(many(6), '4')).toEqual([4, 2]);
  expect(counts(many(2), '4')).toEqual([2]);
});

it('shares the width of a row by the shapes of its photos', () => {
  const [{ photos, share }] = rows(['wide', 'tall']);
  expect(photos.map(({ grow }) => grow)).toEqual([150, 67]);
  expect(share).toBe(100);
});

it('enlarges no photo: the smallest decides for all full rows', () => {
  // 200px high: two of 300px and the gap
  expect(rows(['wide', 'wide', 'small', 'small']).map(({ most }) => most)).toEqual([616, 616]);
});

it('makes a shorter last row as high as the one above', () => {
  const [, last] = rows(many(5));
  expect(last.share).toBe(67);
});

it('leaves out photos that are gone, and is empty without any', () => {
  expect(counts(['wide', 'gone', 'wide'])).toEqual([2]);
  expect(rows(['gone'])).toEqual([]);
  expect(driver({}, { loadImage }).rows).toEqual([]);
});
