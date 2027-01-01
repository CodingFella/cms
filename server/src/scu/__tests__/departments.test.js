// The departments of all schools, and how they find their pages.

import { afterAll, beforeAll, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { initDatabase } from '../../db/index.js';
import { createEntry } from '../../models/entries.js';
import { createTerm, getTerm, listTerms, updateTerm } from '../../models/terms.js';
import { loadAllTypes } from '../../types/loader.js';
import { addDepartments, departmentAt, linkDepartments } from '../departments.js';
import { sectionBanners } from '../sectionBanners.js';

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-departments-'));

beforeAll(async () => {
  initDatabase(path.join(temp, 'test.db'));
  await loadAllTypes(new URL('../../../../content-types/', import.meta.url).pathname);
});
afterAll(() => fs.rmSync(temp, { recursive: true, force: true }));

const find = (name) => listTerms('departments').find((term) => term.name === name);

it('adds what is missing once, and puts one without a school below its own', () => {
  const economics = createTerm('departments', { name: 'Economics', url: 'https://www.scu.edu/business/economics/' });
  const own = createTerm('departments', { name: 'Finance', parentId: economics.id, url: '/mine' });
  expect(addDepartments()).toContain('Economics');
  expect(getTerm(getTerm(economics.id).parent_id).name).toBe('Leavey School of Business');
  expect(getTerm(own.id)).toMatchObject({ parent_id: economics.id, url: '/mine' });
  expect(addDepartments()).toEqual([]);
});

it('links departments to their pages once those are here', () => {
  const page = createEntry({ contentType: 'page', fields: { title: 'Business' } });
  expect(linkDepartments()).toBe(1);
  expect(find('Leavey School of Business').page_id).toBe(page.id);
  const other = createEntry({ contentType: 'page', fields: { title: 'Accounting', parent: page.id } });
  updateTerm(find('Accounting').id, { pageId: page.id });
  expect(linkDepartments()).toBe(0);
  expect(find('Accounting').page_id).not.toBe(other.id);
});

it('leaves out the "Department of" that shows by itself', () => {
  const kickerOf = (title, kicker = 'Department of') =>
    sectionBanners([{ at: '/x', section: { title, kicker, links: [] } }], () => null).get('/x')[1].kicker;
  expect(kickerOf('Marketing')).toBeUndefined();
  expect(kickerOf('Unknown')).toBe('Department of');
  expect(kickerOf('Marketing', 'Center for')).toBe('Center for');
});

it('tells which department a page is in, the nearest one above it', () => {
  expect(departmentAt('/business/marketing/faculty/ann')).toBe('Marketing');
  expect(departmentAt('/business/news/a-story')).toBe('Leavey School of Business');
  expect(departmentAt('/about')).toBeUndefined();
});
