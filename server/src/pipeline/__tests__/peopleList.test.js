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

it('shows only what was picked', () => {
  const dat = {
    title: 'Dat Lee', prefix: 'Fr.', suffix: 'S.J.', classYear: 1986, jobTitle: 'Dean',
    departments: ['d'], email: 'dat@example.com', phone: '555-0100', office: 'Room 1', summary: 'Hi.',
  };
  const context = { loadTerms: () => [{ name: 'Law' }], queryList: () => ({ items: [dat] }) };
  const itemWith = (...picked) => driver({ show: picked }, context).items[0];
  expect(itemWith()).toMatchObject({ title: 'Dat Lee', lines: [], email: false, phone: false, office: false });
  expect(itemWith('nameDetails').title).toBe('Fr. Dat Lee, S.J.');
  expect(itemWith('classYear').title).toBe('Dat Lee ’86');
  expect(itemWith('nameDetails', 'classYear').title).toBe('Fr. Dat Lee, S.J. ’86');
  expect(itemWith('jobTitle', 'department').lines).toEqual(['Dean', 'Law']);
  expect(itemWith('email', 'phone', 'office', 'text')).toMatchObject({
    email: 'dat@example.com', phone: '555-0100', office: 'Room 1', text: 'Hi.',
  });
  // Without a choice
  expect(driver({}, context).items[0]).toMatchObject({ title: 'Fr. Dat Lee, S.J. ’86', lines: ['Dean', 'Law'], email: false });
});

it('shows the text for lists of someone who has one, and else their summary', () => {
  const ann = { title: 'Ann', listText: '<p>Art</p>', summary: 'Ann paints.' };
  const bo = { title: 'Bo', listText: '', summary: 'Bo sings.' };
  const context = { loadTerms: () => [], queryList: () => ({ items: [ann, bo] }) };
  const [first, second] = driver({ show: ['text'] }, context).items;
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
