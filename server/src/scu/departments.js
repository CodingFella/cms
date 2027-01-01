// server/src/scu/departments.js
// The departments of the live site's menu "All Departments and Programs" that
// import-programs.js doesn't find, because no majors or minors of the college are theirs.

import { all } from '../db/index.js';
import path from 'path';
import { getDraftByPath, getEntry } from '../models/entries.js';
import { createTerm, listTerms, updateTerm } from '../models/terms.js';
import { LIVE, linkerTo, localPath } from './site.js';

const ENGINEERING = '/engineering/academic-programs/';

// Named as in the banners of their pages, because "Department of" shows only above the
// exact name. "Accounting & Information Systems" is a page of Accounting, so it isn't here.
const SCHOOLS = [
  {
    name: 'College of Arts and Sciences',
    url: '/cas/',
    departments: { 'Military Science': '/cas/military-science/' },
  },
  {
    name: 'School of Engineering',
    url: '/engineering/',
    departments: {
      'Aerospace Engineering': `${ENGINEERING}aerospace-engineering-program/`,
      'Applied Mathematics': `${ENGINEERING}department-of-applied-mathematics/`,
      Bioengineering: `${ENGINEERING}department-of-bioengineering/`,
      'Civil, Environmental and Sustainable Engineering': `${ENGINEERING}engineering/ce/`,
      'Computer Science and Engineering': `${ENGINEERING}department-of-computer-engineering/`,
      'Electrical and Computer Engineering': `${ENGINEERING}department-of-electrical-engineering/`,
      'Engineering Management & Leadership': `${ENGINEERING}department-of-engineering-management--leadership/`,
      'General Engineering': `${ENGINEERING}general-engineering/`,
      'Mechanical Engineering': `${ENGINEERING}department-of-mechanical-engineering/`,
      'Power Systems and Sustainable Energy': `${ENGINEERING}power-systems-and-sustainable-energy-program/`,
      'Robotics and Automation': `${ENGINEERING}robotics-and-automation-program/`,
    },
  },
  {
    name: 'Leavey School of Business',
    url: '/business/',
    departments: {
      Accounting: '/business/accounting/',
      // The college has it in its menu too, but its page is here.
      Economics: '/business/economics/',
      Finance: '/business/finance/',
      'Information Systems and Analytics': '/business/isa/',
      'Management & Entrepreneurship': '/business/management/',
      Marketing: '/business/marketing/',
    },
  },
];

const TAXONOMY = 'departments';

const findTerm = (name) => listTerms(TAXONOMY).find((term) => term.name.toLowerCase() === name.toLowerCase());

export const isDepartment = (name) => !!findTerm(name);

/** The name of the department whose page is the nearest one above a path, or undefined. */
export function departmentAt(at) {
  const names = new Map();
  for (const { name, url, page_id: pageId } of listTerms(TAXONOMY)) {
    if (pageId) names.set(getEntry(pageId)?.path, name);
    else if (url?.startsWith(`${LIVE}/`)) names.set(localPath(url), name);
  }
  for (let up = at; up !== '/'; up = path.dirname(up)) if (names.has(up)) return names.get(up);
  return undefined;
}

/** The term of that department, if it is one without others below it: not a school. */
export function departmentTermAt(at) {
  const term = findTerm(departmentAt(at) || '');
  return term && !listTerms(TAXONOMY).some(({ parent_id: parentId }) => parentId === term.id) ? term : undefined;
}

/**
 * Adds the schools and departments that aren't there yet. One that is, but below no school,
 * goes below its own; otherwise those stay as they are.
 * @returns {string[]} The names of what was added or moved
 */
export function addDepartments() {
  const changed = [];
  const add = (name, url, parentId) => {
    const term = findTerm(name);
    if (term && (term.parent_id || !parentId)) return term;
    changed.push(name);
    return term
      ? updateTerm(term.id, { parentId })
      : createTerm(TAXONOMY, { name, url: LIVE + url, ...(parentId && { parentId }) });
  };
  for (const { name, url, departments } of SCHOOLS) {
    const school = add(name, url);
    for (const [department, at] of Object.entries(departments)) add(department, at, school.id);
  }
  linkDepartments();
  return changed;
}

/**
 * Points departments with an address on the live site at their pages that are here now.
 * @returns {number} How many
 */
export function linkDepartments() {
  const linkTo = linkerTo(new Set());
  const terms = all(`SELECT id, url FROM terms WHERE taxonomy = ? AND page_id IS NULL AND url LIKE ?`, [
    TAXONOMY,
    `${LIVE}/%`,
  ]);
  const found = terms.map(({ id, url }) => [id, getDraftByPath(linkTo(url))]).filter(([, page]) => page);
  found.forEach(([id, page]) => updateTerm(id, { pageId: page.id }));
  return found.length;
}
