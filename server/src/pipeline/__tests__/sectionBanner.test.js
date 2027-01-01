// The banner of a section, its links to headings, and the pages below that show it.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { initDatabase } from '../../db/index.js';
import { approveEntry, createEntry, getEntry, getEntryByPath, updateEntry } from '../../models/entries.js';
import { findErrors } from '../../models/entryErrors.js';
import { headingsOf, toHeadingLink } from '../../headings.js';
import { createTerm } from '../../models/terms.js';
import { loadAllTypes } from '../../types/loader.js';
import { getTypeById, schemaOf } from '../../types/registry.js';
import { renderPage } from '../page.js';
import { describeSidebar } from '../sidebar.js';

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-section-banner-'));
const siteConfig = { site: { name: 'Test', baseUrl: 'http://localhost:3000' } };

beforeAll(async () => {
  initDatabase(path.join(temp, 'test.db'));
  await loadAllTypes(new URL('../../../../content-types/', import.meta.url).pathname);
});
afterAll(() => fs.rmSync(temp, { recursive: true, force: true }));

const text = (body) => ['rich-text-section', { body }];
const TWO = text('<h2>How to apply</h2><p>a</p><h2>Costs &amp; aid</h2>');

/** `links`: names of headings, or items. */
function makePage(title, { banner, links = [], blocks = [TWO], parent, approve = true, ...own } = {}) {
  const fields = { title, ...(parent && { parent: parent.id }), ...own };
  const page = createEntry({ contentType: 'page', fields });
  const made = blocks.map(([contentType, f]) => createEntry({ contentType, fields: f, parentId: page.id }));
  const headings = headingsOf(
    made.map((b) => ({ id: b.id, schema: getTypeById(b.content_type_id).schema, fields: b.fields })),
    schemaOf,
  );
  const items = links.map((link) =>
    typeof link === 'string' ? { url: toHeadingLink(headings.find((h) => h.text === link)) } : link,
  );
  const top = banner && createEntry({ contentType: 'section-banner', fields: { ...banner, links: items }, parentId: page.id, validate: false });
  const body = [top, ...made].filter(Boolean).map(({ id }) => ({ row: [{ blockId: id, span: 12 }] }));
  updateEntry(page.id, { fields: { ...fields, body } });
  if (approve) approveEntry(page.id);
  return Object.assign(getEntry(page.id), { blockIds: body.map(({ row }) => row[0].blockId) });
}
const live = (at) => renderPage(getEntryByPath(at), siteConfig, 'live');
const bannerOf = (html) => html.match(/<div class="section-banner">[\s\S]*?(?=<h1 class="page-title|<div class="row|<nav class="bread)/)?.[0] ?? '';
const linksOf = (html) =>
  [...(html.match(/<nav[^>]*On this page[\s\S]*?<\/ul>/)?.[0] ?? '').matchAll(/href="([^"]*)">([^<]*)</g)].map(
    ([, url, label]) => [label, url],
  );
const titleOf = (html) => html.match(/<h1[^>]*>.*?<\/h1>/g);

describe('links to headings', () => {
  it('lead to the id that the heading has, and take its text', () => {
    makePage('Aid', { banner: { title: 'Money' }, links: ['How to apply', 'Costs & aid'] });
    const html = live('/aid');
    expect(linksOf(html)).toEqual([['How to apply', '#how-to-apply'], ['Costs &amp; aid', '#costs-aid']]);
    expect(html).toContain('<h2 id="costs-aid">');
    expect(html).not.toContain('data-block');
  });

  it('tell headings with the same text apart', () => {
    const page = makePage('Same', {
      banner: { title: 'x' },
      blocks: [text('<h2>More</h2>'), text('<h2>More</h2>')],
      links: ['More'],
    });
    const [bannerId, , second] = page.blockIds;
    updateEntry(bannerId, { fields: { title: 'x', links: [{ url: { block: second, index: 0, count: 1, text: 'More' } }] } });
    approveEntry(page.id);
    expect(linksOf(live('/same'))).toEqual([['More', '#more-2']]);
  });

  it('reach a heading that is a link itself', () => {
    const cards = ['cards', { items: [{ heading: { text: 'Card', level: 'h2' }, url: '/x' }] }];
    makePage('Cards', { banner: { title: 'x' }, blocks: [cards], links: ['Card'] });
    const html = live('/cards');
    expect(linksOf(html)).toEqual([['Card', '#card']]);
    expect(html).toMatch(/<h2[^>]* id="card"/);
  });

  it('follow a new text, but only once that is published', () => {
    const page = makePage('Rename', { banner: { title: 'x' }, links: ['How to apply'] });
    updateEntry(page.blockIds[1], { fields: { body: '<h2>Apply now</h2><h2>Costs &amp; aid</h2>' } });
    expect(linksOf(live('/rename'))).toEqual([['How to apply', '#how-to-apply']]);
    expect(findErrors(getEntry(page.id)).counts).toEqual({});
    approveEntry(page.id);
    expect(linksOf(live('/rename'))).toEqual([['Apply now', '#apply-now']]);
  });

  it('are an error, and not shown, once the heading is gone', () => {
    const page = makePage('Gone', { banner: { title: 'x' }, links: ['How to apply', 'Costs & aid'] });
    updateEntry(page.blockIds[1], { fields: { body: '<h2>Costs &amp; aid</h2>' } });
    expect(getEntry(page.blockIds[0]).status).toBe('approved');
    expect(findErrors(getEntry(page.id)).counts).toEqual({ body: 1 });
    expect(linksOf(renderPage(getEntry(page.id), siteConfig, 'preview'))).toEqual([['Costs &amp; aid', '#costs-aid']]);
  });

  it('can also be other pages, by their title, and other sites only with a text', () => {
    makePage('Visit us');
    const page = makePage('Mixed', {
      banner: { title: 'x' },
      links: [{ url: '/visit-us' }, { url: 'https://a.example' }, { label: 'A', url: 'https://a.example' }],
    });
    expect(linksOf(live('/mixed'))).toEqual([['Visit us', '/visit-us'], ['A', 'https://a.example']]);
    updateEntry(page.blockIds[0], { fields: getEntry(page.blockIds[0]).fields, validate: false });
    expect(findErrors(getEntry(page.id)).counts).toEqual({ body: 1 });
  });
});

describe('the title', () => {
  it('goes above that of the page, which stays the only h1', () => {
    makePage('Team', { banner: { title: 'Advising' } });
    const html = live('/team');
    expect(titleOf(html)).toEqual(['<h1 class="page-title">Team</h1>']);
    expect(html.indexOf('Advising')).toBeLessThan(html.indexOf('<h1'));
    expect(bannerOf(html)).not.toContain('<nav');
  });

  it('is the headline if the page has the same one, or if it is left empty', () => {
    for (const [title, banner] of [['Same title', { title: 'Same title' }], ['No title', { text: 'Hi' }]]) {
      makePage(title, { banner });
      const html = live(`/${title.toLowerCase().replace(' ', '-')}`);
      expect(titleOf(html)).toHaveLength(1);
      expect(titleOf(html)[0]).toContain(`text-white">${title}`);
    }
  });

  it('gives way to the title that the switch of the page asks for', () => {
    makePage('Switch', { banner: { title: 'Switch' }, showTitle: true });
    expect(titleOf(live('/switch'))).toEqual(['<h1 class="page-title">Switch</h1>']);
  });
});

describe('on the pages below', () => {
  it('shows if asked to, links to its page, and leaves its own links out', () => {
    const top = makePage('Advising', { banner: { title: 'Advising', showBelow: true }, links: ['How to apply'] });
    const mid = makePage('Languages', { parent: top });
    makePage('Deep', { parent: mid });
    for (const at of ['/advising/languages', '/advising/languages/deep']) {
      const html = live(at);
      expect(bannerOf(html)).toContain('href="/advising">Advising</a>');
      expect(linksOf(html)).toEqual([]);
      expect(titleOf(html)[0]).toContain('page-title');
    }
    expect(describeSidebar(getEntry(mid.id)).banner).toEqual({ id: top.id, title: 'Advising' });
    expect(describeSidebar(getEntry(top.id)).banner).toBeNull();
  });

  it('takes the links of a banner without a title there', () => {
    const top = makePage('Parent', { banner: { title: 'Shared', text: 'Line', showBelow: true } });
    makePage('Own links', { parent: top, banner: {}, links: ['How to apply'] });
    const html = live('/parent/own-links');
    expect(bannerOf(html)).toMatch(/Shared[\s\S]*Line/);
    expect(linksOf(html)).toEqual([['How to apply', '#how-to-apply']]);
  });

  it('gives way to a banner with a title, and stays away without the switch', () => {
    const top = makePage('Over', { banner: { title: 'Over', showBelow: true } });
    const mid = makePage('Other', { parent: top, banner: { title: 'Another' } });
    expect(bannerOf(live('/over/other'))).toContain('Another');
    makePage('Third', { parent: mid });
    expect(bannerOf(live('/over/other/third'))).toContain('Over');
    const plain = makePage('Plain', { banner: { title: 'Plain' } });
    makePage('Under', { parent: plain });
    expect(bannerOf(live('/plain/under'))).toBe('');
  });

  it('changes there only once it is published', () => {
    const top = makePage('Draft', { banner: { title: 'First', showBelow: true } });
    const page = makePage('Kid', { parent: top });
    updateEntry(top.blockIds[0], { fields: { title: 'Second', showBelow: true } });
    expect(bannerOf(live('/draft/kid'))).toContain('First');
    expect(renderPage(getEntry(page.id), siteConfig, 'preview')).toContain('Second');
    approveEntry(top.id);
    expect(bannerOf(live('/draft/kid'))).toContain('Second');
  });
});

it('goes at the top wherever it is in the page, and not twice', () => {
  const page = makePage('Order', { banner: { title: 'Top one' } });
  const [first, ...rest] = page.blockIds;
  const body = [...rest, first].map((id) => ({ row: [{ blockId: id, span: 12 }] }));
  updateEntry(page.id, { fields: { ...page.fields, body } });
  approveEntry(page.id);
  const html = live('/order');
  expect(html.match(/Top one/g)).toHaveLength(1);
  expect(html.indexOf('Top one')).toBeLessThan(html.indexOf('How to apply'));
});

describe('the menu of departments and programs', () => {
  const school = {};
  const menuOf = (html) => html.match(/<nav[^>]*Departments and programs[\s\S]*?md:hidden/)?.[0] ?? '';
  const rowsOf = (html) =>
    [...menuOf(html).matchAll(/<p [^>]*>([^<]*)<\/p>|<a [^>]*href="([^"]*)"([^>]*)>([^<]*)</g)].map(
      ([, heading, url, rest, label]) => heading ?? [label, url, rest.match(/current="(\w+)"/)?.[1]].filter(Boolean),
    );
  const makeProgram = (title, { parent = school.catalog, ...fields } = {}) => {
    const program = createEntry({ contentType: 'program', fields: { title, parent: parent.id, offeredAs: 'minor', ...fields } });
    approveEntry(program.id);
    return program;
  };

  beforeAll(() => {
    school.page = makePage('Arts');
    school.catalog = makePage('Catalog', { parent: school.page });
    school.minor = makePage('Ecology', {
      parent: school.page,
      banner: { title: 'Ecology', kicker: 'Minor in', style: 'department', departmentMenu: true, showBelow: true },
    });
    makePage('Goals', { parent: school.minor, banner: {}, links: ['How to apply'] });
    const arts = createTerm('departments', { name: 'School of Arts', pageId: school.page.id });
    const biology = createTerm('departments', { name: 'Biology', parentId: arts.id, url: 'https://a.example/bio/' });
    createTerm('departments', { name: 'Art', parentId: arts.id, url: '/art' });
    createTerm('departments', { name: 'No address', parentId: arts.id });
    createTerm('departments', { name: 'Human Resources', url: '/hr' });
    makeProgram('Ecology', { link: '/arts/ecology' });
    makeProgram('Zoology', { link: '/zoo', departments: [biology.id] });
    makeProgram('No link');
  });

  it('has the departments of each school, then the programs without one, but no offices', () => {
    expect(rowsOf(live('/arts/ecology'))).toEqual([
      'School of Arts',
      ['Art', '/art'],
      ['Biology', 'https://a.example/bio/'],
      'Interdisciplinary programs',
      ['Ecology', '/arts/ecology', 'page'],
    ]);
  });

  it('shows on the pages below in the same style, also with links of their own', () => {
    const html = live('/arts/ecology/goals');
    expect(rowsOf(html)).toContainEqual(['Ecology', '/arts/ecology', 'true']);
    expect(bannerOf(html)).toContain('Minor in');
    expect(linksOf(html)).toEqual([['How to apply', '#how-to-apply']]);
  });

  it('puts programs that are below no school in a group of their own', () => {
    const program = makeProgram('Elsewhere', { parent: makePage('Other place'), link: '/else' });
    expect(rowsOf(live('/arts/ecology')).slice(-2)).toEqual(['Interdisciplinary programs', ['Elsewhere', '/else']]);
    updateEntry(program.id, { fields: { ...program.fields, title: 'Renamed' } });
    expect(menuOf(live('/arts/ecology'))).toContain('Elsewhere');
    expect(menuOf(renderPage(getEntry(school.minor.id), siteConfig, 'preview'))).toContain('Renamed');
  });

  it('goes with "Department of" above the name of a department, but not of a program', () => {
    const arts = createTerm('departments', { name: 'School of Words' });
    const style = { style: 'department', showBelow: true };
    for (const [title, name, banner] of [
      ['English', 'English', style],
      ['Neuroscience', 'Neuroscience', { ...style, title: 'Neuroscience Program' }],
      ['History', 'History', { ...style, kicker: 'Institute of' }],
    ]) {
      const page = makePage(title, { banner });
      makePage('Below', { parent: page });
      createTerm('departments', { name, parentId: arts.id, pageId: page.id });
    }
    const wordsOf = (at) => bannerOf(live(at)).match(/(Department|Institute) of/)?.[0];
    expect(['/english', '/english/below', '/neuroscience', '/history'].map(wordsOf)).toEqual([
      'Department of',
      'Department of',
      undefined,
      'Institute of',
    ]);
    expect(live('/arts/ecology')).not.toContain('Department of');
  });

  it('is left out without the switch, and for an ordinary section', () => {
    for (const [title, banner] of [['Without menu', { style: 'department' }], ['In the middle', { departmentMenu: true }]]) {
      makePage(title, { banner });
      expect(menuOf(live(`/${title.toLowerCase().replaceAll(' ', '-')}`))).toBe('');
    }
  });
});
