// server/src/scu/__tests__/t4Map.test.js
// Made-up items in the shape of T4's API.

import { describe, expect, it } from 'vitest';
import { addressesOf, fit, toDay, toPerson, toStory } from '../t4Map.js';

const lists = {
  68: { 1: 'Ethics', 2: 'School of Educaton and Counseling Psychology' },
  88: { 5: 'Faculty' },
  293: { 1: 'noindex' },
};
const t4 = { list: async (id) => new Map(Object.entries(lists[id])) };
const linkTo = (url) => url.replace('https://www.scu.edu/here/', '/here/');
const item = (elements, extra) => ({
  id: 9,
  name: 'Item',
  status: 0,
  lastModified: Date.UTC(2026, 0, 5, 20),
  elements: Object.fromEntries(Object.entries(elements).map(([name, v], i) => [`${name}#${i}:1`, v])),
  ...extra,
});
const page = (main) => ({
  url: 'https://www.scu.edu/news/a.html',
  html: `<meta property="og:image" content="/media/shared.jpg"><main>${main}</main>`,
});
const STORY = `<h2 class="media-heading">Live title</h2>
  <figure><img src="/media/robot.jpg" alt="A robot"><figcaption>At work</figcaption></figure>
  <p class="story-author">By Ana Silva</p><p class="story-date">May 31, 2026</p>
  <div id="storyBody"><p>Text with a <a href="/here/x/">link</a>.</p></div>`;

describe('a story', () => {
  it('has its text and photo from the live page, and the rest from T4', async () => {
    const elements = {
      Title: 'Robots&#39; day',
      'Publish Date': '2026-05-30T00:00:00',
      Summary: '<p>Short</p>',
      'SCU Tags': '68:1, 2',
      'Custom Tags': 'robots, Robots, AI ',
      'Hide from Search Engines': '293:1',
    };
    const { fields, terms, blocks, photo, notes } = await toStory(item(elements), {
      t4,
      page: page(STORY),
      linkTo,
    });
    expect(fields).toEqual({
      title: "Robots' day",
      publishDate: '2026-05-30',
      endDate: '',
      summary: 'Short',
      caption: 'At work',
      byline: 'Ana Silva',
      externalUrl: '',
      hideFromSearch: true,
    });
    expect(terms).toEqual({
      topics: ['Ethics'],
      departments: ['School of Education and Counseling Psychology'],
      tags: ['Robots', 'AI'],
    });
    expect(photo).toEqual({ url: 'https://www.scu.edu/media/robot.jpg', alt: 'A robot' });
    expect(blocks).toEqual([
      ['rich-text-section', { body: '<p>Text with a <a href="/here/x/">link</a>.</p>' }],
    ]);
    expect(notes).toEqual([]);
  });

  it('leaves out a first heading that repeats the summary', async () => {
    const elements = { Title: 'x', 'Publish Date': '20260102', Summary: 'Students help owners make their own shops better.' };
    const read = async (heading) => {
      const at = page(STORY.replace('<p>Text', `<h4><em>${heading}</em></h4><p>Text`));
      return (await toStory(item(elements), { t4, page: at, linkTo })).blocks[0][1].body;
    };
    expect(await read('Students help owners to make their own shops better')).toMatch(/^<p>Text/);
    expect(await read('How students help')).toMatch(/^<h2>/);
  });

  it('can be only a link to another site, and is left out without a page or approval', async () => {
    const more = { Title: 'Elsewhere', 'Publish Date': '20260102', 'More Info': 'https://other.example/a' };
    const { fields, blocks } = await toStory(item(more), { t4, page: null, linkTo });
    expect(fields.externalUrl).toBe('https://other.example/a');
    expect(blocks).toEqual([]);
    const read = (it, at = null) => toStory(it, { t4, page: at, linkTo });
    await expect(read(item({ Title: 'x' }))).rejects.toThrow('no page');
    await expect(read(item({ Title: 'x' }, { status: 3 }), page(STORY))).rejects.toThrow('live at https');
  });

  it('says so when it has to guess the date', async () => {
    const { fields, notes } = await toStory(
      item({ Title: 'x', 'Publish Date': '03/04/2026' }),
      { t4, page: page('<p>Plain</p>'), linkTo },
    );
    expect(fields.publishDate).toBe('2026-01-05');
    expect(notes.join()).toMatch(/not laid out like a story.*no readable publish date/);
  });
});

it('turns a profile into a person with headed text', async () => {
  const elements = {
    Name: 'de la Cruz, Ana',
    Group_23: '88:5',
    'First Name': 'Ana',
    'Last Name': 'de la Cruz',
    Suffix: 'Ph.D.',
    'Class year': "'11",
    Title: 'Professor',
    Organization: 'Law &amp; Ethics',
    Email: 'ana@example.edu',
    URL: 'www.ana.example/me',
    'Social Media': 'https:&#x2F;&#x2F;www.linkedin.com&#x2F;in&#x2F;ana, https://other.example/ana',
    'Full Description': '<p>Works on <a href="<t4 type="sslink" sslink_id="4"/>">robots</a>.</p>',
    Education: 'PhD, Rome\nMA, Oslo',
    Courses: '<ul><li>LAW 1</li></ul>',
    'Phonebook ID': 'ADeLaCruz',
    Image: '123',
    'Curriculum vitae': '456',
    'Areas of Specialization': '',
    'Full content display': '56:217',
  };
  const { fields, terms, blocks, photo, notes, unknown } = await toPerson(item(elements), {
    t4,
    page: page('<!--<img src="/no.jpg">--><img src="/media/ana.jpg" alt="Someone"><p>Hi</p>'),
    linkTo,
  });
  expect(fields).toMatchObject({
    title: 'Ana de la Cruz',
    suffix: 'Ph.D.',
    classYear: 2011,
    sortName: 'de la Cruz, Ana',
    jobTitle: 'Professor, Law & Ethics',
    links: [
      { label: 'Website', url: 'https://www.ana.example/me' },
      { label: 'LinkedIn', url: 'https://www.linkedin.com/in/ana' },
      { label: 'other.example', url: 'https://other.example/ana' },
    ],
    phonebookId: 'adelacruz',
  });
  expect(terms.groups).toEqual(['Faculty']);
  expect(blocks).toEqual([
    [
      'rich-text-section',
      {
        body:
          '<p>Works on robots.</p><h2>Education</h2><p>PhD, Rome</p><p>MA, Oslo</p>' +
          '<h2>Courses</h2><ul><li><p>LAW 1</p></li></ul>',
      },
    ],
  ]);
  expect(photo).toEqual({ url: 'https://www.scu.edu/media/ana.jpg', alt: 'Ana de la Cruz' });
  expect(notes).toEqual(['link lost: "robots"']);
  expect(unknown).toEqual(['Curriculum vitae']);
});

it('reads dates that can only mean one day', () => {
  expect(toDay('2026-05-31 08:00:00')).toBe('2026-05-31');
  expect(toDay('20260531143000')).toBe('2026-05-31');
  expect(toDay('31/05/2026')).toBe('2026-05-31');
  expect(toDay('5/31/2026')).toBe('2026-05-31');
  expect(toDay('Sunday, May 31, 2026')).toBe('2026-05-31');
  expect(toDay(String(Date.UTC(2026, 5, 1, 2)))).toBe('2026-05-31'); // still May in California
  expect(toDay('03/04/2026')).toBeNull();
  expect(toDay('2026-02-31')).toBeNull();
  expect(toDay('')).toBeNull();
});

it('finds where an item is live, and cuts text between words', () => {
  const section = { url: '/news/' };
  const base = 'https://www.scu.edu';
  expect(addressesOf('story', { fulltexturl: '/news/a.html', Title: 'A b' }, section, base)).toEqual([
    'https://www.scu.edu/news/a.html',
    'https://www.scu.edu/news/a-b.html',
  ]);
  const own = { url: '/eng/ana/', isProfile: true };
  expect(addressesOf('person', { fulltexturl: '/eng/ana/dean.html' }, own, base)).toEqual([
    'https://www.scu.edu/eng/ana/',
    'https://www.scu.edu/eng/ana/dean.html',
  ]);
  expect(fit('one two three', 11)).toBe('one two...');
});
