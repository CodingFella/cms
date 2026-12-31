// server/src/scu/__tests__/policies.test.js
// Made-up policies in the markup of the live site.

import { parseDocument } from 'htmlparser2';
import { describe, expect, it } from 'vitest';
import { extraKeywords, readDate, readPolicy, readPolicyIndex } from '../policies.js';
import { readPolicyText } from '../policyText.js';

const URL_ = 'https://www.scu.edu/university-policies/';
const linkTo = (url) => url.replace('https://www.scu.edu/university-policies/', '/rules/');
const read = (html) =>
  readPolicyText(parseDocument(html).children, (href) => linkTo(new URL(href, URL_).href));
const body = (html) => read(html)[0][1].body;

describe('readPolicyText', () => {
  it('keeps the numbering of lists, also inside of each other', () => {
    expect(
      body(
        '<ol style="list-style-type: upper-alpha;"><li>One<ol type="i" start="3"><li>Deep</li></ol></li></ol>',
      ),
    ).toBe('<ol type="A"><li><p>One</p><ol type="i" start="3"><li><p>Deep</p></li></ol></li></ol>');
  });

  it('puts a list that has an item for itself into the item above it', () => {
    expect(
      body('<ul><li>One</li><li style="list-style-type: none;"><ul><li>Deep</li></ul></li></ul>'),
    ).toBe('<ul><li><p>One</p><ul><li><p>Deep</p></li></ul></li></ul>');
  });

  it('keeps line breaks and the levels of headings', () => {
    expect(body('<h4>Office</h4><p>Room 1<br>Phone<br><br>Next</p>')).toBe(
      '<h4>Office</h4><p>Room 1<br>Phone</p><p>Next</p>',
    );
  });

  it('points links at the ids that headings get here', () => {
    expect(body('<p><a href="#d.en.1">Go</a></p><h2>Same</h2><h2 id="d.en.1">Same</h2>')).toContain(
      '<a href="#same-2">Go</a>',
    );
    expect(() => read('<p><a href="#gone">Go</a></p>')).toThrow('No heading');
  });

  it('puts bold links in the order the editor has', () => {
    expect(body('<p><strong><a href="/a/">Go</a></strong></p>')).toBe(
      '<p><a href="https://www.scu.edu/a/"><strong>Go</strong></a></p>',
    );
  });

  it('makes a table a block of its own', () => {
    const table =
      '<table><thead><tr><th>Word</th><th>Meaning</th></tr></thead><tbody><tr><td>Fee</td><td><p>Money</p></td></tr></tbody></table>';
    const blocks = read(`<p>Before</p>${table}<p>After</p>`);
    expect(blocks.map(([type]) => type)).toEqual(['rich-text-section', 'definitions', 'rich-text-section']);
    expect(blocks[1][1]).toEqual({
      termLabel: 'Word',
      definitionLabel: 'Meaning',
      items: [{ term: 'Fee', definition: '<p>Money</p>' }],
    });
  });

  it('stops at what it would lose', () => {
    expect(() => read('<p><img src="a.png"></p>')).toThrow();
    expect(() => read('<table><tr><td>1</td><td>2</td><td>3</td></tr></table>')).toThrow();
  });
});

it('reads dates with and without a day', () => {
  expect(readDate('Nov. 2, 2025')).toEqual({ date: '2025-11-02', monthOnly: false });
  expect(readDate('March 2026')).toEqual({ date: '2026-03-01', monthOnly: true });
  expect(() => readDate('soon')).toThrow();
});

it('reads a policy with its dates, offices and buttons', () => {
  const policy = readPolicy(
    `<aside><div class="policy-sidebar">
       <div><a href="/mail/">Mail Room</a></div>
       <ul class="policy-contact"><li>Location: Hall</li><li>Email: mail@example.edu</li></ul>
     </div><a class="btn" href="/university-policies/form/">Form</a></aside>
     <main><h1>Mail Policy</h1>
       <p><strong>Effective Date:</strong> Jan. 1, 2026<br><strong>Last Revision:</strong> Feb. 2, 2026</p>
       <h2>Purpose</h2><p>Letters.</p></main>`,
    `${URL_}mail/`,
    linkTo,
  );
  expect(policy).toMatchObject({
    title: 'Mail Policy',
    effectiveDate: '2026-01-01',
    revisedDate: '2026-02-02',
    monthOnly: false,
    offices: [
      { name: 'Mail Room', url: 'https://www.scu.edu/mail/', location: 'Hall', email: 'mail@example.edu', phone: '' },
    ],
    buttons: [{ label: 'Form', url: '/rules/form/' }],
    blocks: [['rich-text-section', { body: '<h2>Purpose</h2><p>Letters.</p>' }]],
  });
});

it('reads the list of policies and the band above it', () => {
  const index = readPolicyIndex(
    `<title>Rules - Site</title><main>
       <div class="block" style="background: url('/img/a.jpg')">
         <h1>Our Rules</h1><form action="/university-policies/search/"><input placeholder="Find"></form>
         <div class="hold-accordion"><p>Intro</p></div>
         <div class="accordion-item"><h2>More</h2><div class="collapse"><p>Text</p></div></div>
       </div>
       <section class="filter-group"><h2 class="filter-group-title">Safety</h2>
         <a class="filter-card" href="/university-policies/mail/" data-keywords="mail letters">
           <span class="filter-card-link">Mail Policy</span><span class="filter-card-tag">Post</span></a>
       </section></main>`,
    URL_,
    linkTo,
  );
  expect(index.title).toBe('Rules');
  expect(index.photo.url).toBe('https://www.scu.edu/img/a.jpg');
  expect(index.band).toEqual({
    heading: { text: 'Our Rules', level: 'h1' },
    searchUrl: '/rules/search/',
    searchLabel: 'Find',
    text: '<p>Intro</p>',
    items: [{ heading: { text: 'More', level: 'h2' }, body: '<p>Text</p>' }],
  });
  expect(index.cards).toEqual([
    { url: `${URL_}mail/`, title: 'Mail Policy', area: 'Safety', categories: ['Post'], words: 'mail letters' },
  ]);
});

it('keeps only the words that are not searched anyway', () => {
  expect(extraKeywords('Mail Policy letters post', ['Mail Policy', 'Post'])).toBe('letters');
});
