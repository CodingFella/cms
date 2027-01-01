// The people on the pages of the live site. All names are made up.

import { expect, it } from 'vitest';
import { alumAsPerson, groupsOf, peopleOf, summaryOf, takeGraduation, toPerson, withPeopleLists } from '../people.js';

const text = (body) => [['rich-text-section', { body }]];

it('takes whole sentences from the start of a profile as its summary, without its headline', () => {
  const headline = '<p><strong>A headline in bold that is longer than forty letters</strong></p>';
  const first = `Ann Example, S.J. works &amp; lives here. ${'She likes it a lot. '.repeat(20)}`;
  const summary = summaryOf(text(`${headline}<p>${first}</p>`));
  expect(summary).toMatch(/^Ann Example, S\.J\. works & lives here\. She likes/);
  expect(summary).toMatch(/lot\.$/);
  expect(summary.length).toBeLessThanOrEqual(300);
  expect(summaryOf([])).toBe('');
  const oneParagraph = '<p><strong>A headline</strong><br>The text of the profile is here,<br>on two lines.</p>';
  expect(summaryOf(text(oneParagraph))).toBe('The text of the profile is here, on two lines.');
});

it('replaces staff, and cards that all lead to profiles below the page, by one list', () => {
  const card = (url) => ({ heading: { text: 'x' }, url });
  const profiles = new Set(['/p/a', '/p/b', '/other/c']);
  const curated = ['cards', { items: [card('/p/a'), card('https://example.com/')] }];
  const elsewhere = ['cards', { items: [card('/other/c')] }];
  const blocks = [['cards', { items: [card('/p/a')] }], ['cards', { items: [card('/p/b')] }], curated, elsewhere];
  const result = withPeopleLists(blocks, '/p', profiles);
  expect(result).toHaveLength(3);
  expect(result[0]).toMatchObject(['people-list', { section: 'self', style: 'beside', photoSize: 'large', show: expect.arrayContaining(['email', 'text']) }]);
  expect(result.slice(1)).toEqual([curated, elsewhere]);

  const staff = ['people', { items: [{ name: 'Ann Example' }] }];
  expect(withPeopleLists([staff], '/p', profiles)[0]).toMatchObject([
    'people-list',
    { style: 'round', columns: '2' },
  ]);
  expect(peopleOf([staff], '/p')).toEqual([{ contact: { name: 'Ann Example' }, at: '/p/ann-example' }]);
});

it('takes degrees and the class out of a name', async () => {
  const profile = await toPerson({ profile: {}, title: "Bo B. Example MBA'76", url: 'https://x.test/' }, '/p/bo');
  expect(profile.fields).toMatchObject({ title: 'Bo B. Example', suffix: 'MBA', classYear: 1976, links: [] });
  const contact = await toPerson({ name: 'Ann Example', url: '/directory/1' }, '/p/ann');
  expect(contact.fields.classYear).toBeUndefined();
  expect(contact.fields.links).toEqual([{ label: 'Phonebook', url: 'https://www.scu.edu/directory/1' }]);
});

it('makes a list for each group of people, with the heading above it', () => {
  const group = (name, style) => ['people', { items: [{ name, style, text: '<p>Major: Art</p>' }] }];
  const blocks = [
    ...text('<p>Hello</p><h3>Leads &amp; more</h3>'),
    group('Ann Lee', 'boxed'),
    ...text('<h3>Others</h3>'),
    group('Bo Ray', 'beside'),
  ];
  expect(withPeopleLists(blocks, '/p', new Set())).toMatchObject([
    ['rich-text-section', { body: '<p>Hello</p>' }],
    ['people-list', { heading: { text: 'Leads & more', level: 'h3' }, style: 'boxed', columns: '4', show: ['nameDetails', 'classYear', 'jobTitle', 'department', 'text'] }],
    ['people-list', { heading: { text: 'Others', level: 'h3' }, style: 'beside', show: expect.arrayContaining(['phone', 'text']) }],
  ]);
  expect(groupsOf(blocks, '/p').map((people) => people.map(({ at }) => at))).toEqual([['/p/ann-lee'], ['/p/bo-ray']]);
});

it('shows a large group on one page, in the columns it has there', () => {
  const items = Array.from({ length: 58 }, (_, i) => ({ name: `Ann ${i}`, style: 'beside', columns: '2', text: '<p>Major: Art</p>' }));
  expect(withPeopleLists([['people', { items }]], '/p', new Set())[0][1]).toMatchObject({ count: 58, columns: '2' });
});

it('keeps all that is said about a student without a page, with its links', async () => {
  const clubs = 'Club, '.repeat(80).trim();
  const text = `<p><strong>Major</strong>: Art<br>Clubs: ${clubs}</p><p>Mentor: <a href="/bo">Bo</a></p>`;
  const { fields } = await toPerson({ name: 'Ann Lee', text }, '/p/ann-lee');
  expect(fields).toMatchObject({ listText: text, summary: '' });
});

it('keeps the lines about a student, in lists and on their page', async () => {
  const body = '<p>Major: Art</p><p>Clubs: <em>Review</em></p>';
  const student = await toPerson({ name: 'Ann Lee ’27', text: body }, '/p/ann-lee-27');
  expect(student.fields).toMatchObject({ hasPage: false, listText: body, title: 'Ann Lee', classYear: 2027 });
  expect(student.blocks).toEqual([['rich-text-section', { body }]]);
});

it('makes a person of a story about someone with a class year', async () => {
  const story = { summary: 'I loved it.', subhead: 'Writer', photo: null, date: '', author: '' };
  const page = { title: 'Ann B. Lee, Class of 2011', story, blocks: [] };
  const person = await toPerson(alumAsPerson(page), '/stories/ann');
  expect(person.collection).toBe('person');
  expect(person.fields).toMatchObject({ title: 'Ann B. Lee', classYear: 2011, jobTitle: 'Writer', summary: 'I loved it.' });
  const other = { ...page, title: 'A New Book' };
  expect(alumAsPerson(other)).toBe(other);
});

it('takes the graduation year out of the text for lists', () => {
  const line = '<strong>Graduation Year</strong>: 2028';
  const major = '<strong>Major</strong>: Art';
  const text = `<p>${major}</p>`;
  for (const html of [`<p>${major}<br />${line}</p>`, `<p>${line}<br>${major}</p>`, `${text}<p>${line}</p>`]) {
    expect(takeGraduation(html)).toEqual({ text, classYear: 2028 });
  }
  expect(takeGraduation(text)).toEqual({ text });
});
