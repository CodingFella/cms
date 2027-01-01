import { expect, it } from 'vitest';
import driver from '../../../../content-types/people-list/driver.js';

const show = (style, siteConfig = {}) => {
  const ann = { title: 'Ann', email: 'ann@example.com', phone: '555-0100' };
  return driver({ style }, { siteConfig, loadTerms: () => [], queryList: () => ({ items: [ann] }) });
};

it('gives people without a photo the picture of the site', () => {
  expect(show('round', { personPhoto: '/none.webp' })).toMatchObject({ noPhoto: '/none.webp', photo: 'square' });
  expect(show('round').noPhoto).toBeUndefined();
});

it('shows contact details where the photo is beside them', () => {
  for (const style of ['beside', 'round']) {
    expect(show(style).items[0]).toMatchObject({ email: 'ann@example.com', phone: '555-0100' });
  }
  expect(show('boxed').items[0]).not.toHaveProperty('email');
});

it('shows the text for lists of someone who has one, and else their summary', () => {
  const ann = { title: 'Ann', listText: '<p>Art</p>', summary: 'Ann paints.' };
  const bo = { title: 'Bo', listText: '', summary: 'Bo sings.' };
  const context = { loadTerms: () => [], queryList: () => ({ items: [ann, bo] }) };
  const [first, second] = driver({ showSummary: true }, context).items;
  expect(first.html).toBe('<p>Art</p>');
  expect(first).not.toHaveProperty('text');
  expect(second.text).toBe('Bo sings.');
  expect(driver({}, context).items[0]).not.toHaveProperty('html');
});

it('leaves out the department on its own pages, where it is that of everyone', () => {
  const ann = { title: 'Ann', jobTitle: 'Lecturer', departments: ['d'] };
  const linesOn = (pagePath) =>
    driver({}, { pagePath, loadTerms: () => [{ name: 'English', url: '/cas/english' }], queryList: () => ({ items: [ann] }) }).items[0].lines;
  expect(linesOn('/cas/english/staff')).toEqual(['Lecturer']);
  expect(linesOn('/cas/english')).toEqual(['Lecturer']);
  expect(linesOn('/cas/english-club')).toEqual(['Lecturer', 'English']);
});
