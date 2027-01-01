// Made-up cards in the markup that convertPage makes.

import { expect, it } from 'vitest';
import { isProgramCards, linksBelow, readPrograms } from '../programs.js';

const card = (name, lines, text, photo) => ({
  heading: { text: name, level: 'h2' },
  url: `/${name}`,
  ...(photo && { photo }),
  text: `<p>${lines}</p>${text ? `<p>${text}</p>` : ''}`,
});
const photo = { url: 'https://example.edu/a.jpg', alt: 'A' };
const departments = [
  { name: 'Art and Design', url: '/art' },
  { name: 'Biology', url: '/biology' },
  { name: 'Dance', url: '/dance' },
];

it('makes one program of each name, with what it is offered as', () => {
  const { programs } = readPrograms(
    [card('Art & Design', 'Majors: Studio Art, Design<br>Minor: Design', 'About both.', photo)],
    departments,
  );
  expect(programs).toEqual([
    { name: 'Studio Art', slug: 'studio-art', offeredAs: 'major', department: 'Art and Design', url: '/Art & Design', summary: '' },
    { name: 'Design', slug: 'design', offeredAs: 'both', department: 'Art and Design', url: '/Art & Design', summary: '' },
  ]);
});

it('gives the photo and text to the program that they are about, or else the text to the department', () => {
  const found = readPrograms(
    [
      card('Art & Design', 'Majors: Studio Art, Design', 'About both.', photo),
      card('Biology', 'Major: Biology<br>Minors: Biology, Plants', 'About biology.', photo),
    ],
    departments,
  );
  expect(found.departments).toEqual([
    { name: 'Art and Design', url: '/art', description: 'About both.' },
    { name: 'Biology', url: '/biology', description: '' },
  ]);
  const [biology, plants] = found.programs.slice(2);
  expect(biology).toMatchObject({ offeredAs: 'both', summary: 'About biology.', photo });
  expect(plants).toMatchObject({ offeredAs: 'minor', summary: '' });
  expect(plants).not.toHaveProperty('photo');
});

it('keeps a name with commas whole, and leaves out a department that does not exist', () => {
  const [program, ...others] = readPrograms(
    [card('Greek, Latin, and Old Studies', 'Minor: Greek, Latin, and Old Studies', 'Old &amp; new.')],
    departments,
  ).programs;
  expect(others).toEqual([]);
  expect(program).toMatchObject({ name: 'Greek, Latin, and Old Studies', summary: 'Old & new.' });
  expect(program).not.toHaveProperty('department');
});

it('stops at a line that it does not know', () => {
  expect(() => readPrograms([card('Dance', 'Certificate: Dance')], departments)).toThrow(/Certificate/);
});

it('finds the cards, and the links below a heading', () => {
  expect(isProgramCards(['cards', { items: [card('Dance', 'Minor: Dance')] }])).toBe(true);
  expect(isProgramCards(['cards', { items: [{ text: '<p>Other</p>' }] }])).toBe(false);
  const body = '<h2>A &amp; B</h2><ul><li><p><a href="/a">A &amp; a</a></p></li></ul><h2>C</h2><p><a href="/c">C</a></p>';
  expect(linksBelow([['rich-text-section', { body }]], 'A &amp; B')).toEqual([{ name: 'A & a', url: '/a' }]);
});
