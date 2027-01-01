// server/src/pipeline/departmentMenu.js
// The menu of all departments and programs, which a section banner can have. Nobody types
// it: the departments are terms, and the programs without one are in the list of programs.

import { all } from '../db/index.js';
import { getEntry } from '../models/entries.js';
import { queryRecords } from '../models/records.js';

const ALL = 500; // the most programs, as in program-list

const byName = (a, b) => a.name.localeCompare(b.name);

/** Schools are the terms with others below them. The rest at the top are offices. */
const listDepartments = () =>
  all(
    `SELECT term.id, school.id AS school_id, school.name AS school, school.page_id
     FROM terms term JOIN terms school ON school.id = term.parent_id
     WHERE term.taxonomy = 'departments' AND school.parent_id IS NULL`,
  );

/**
 * Each school with its departments, and with the programs that no department has. Those are
 * below the school whose page they are under, or else in a group of their own at the end.
 * What leads nowhere is left out.
 * @param {import('./context.js').Context} context
 * @returns {{ name: string, departments: { name: string, url: string }[],
 *   programs: { name: string, url: string }[] }[]}
 */
export function buildDepartmentMenu(context) {
  const live = context.mode !== 'preview';
  const schools = new Map();
  for (const { id, school_id: schoolId, school, page_id: pageId } of listDepartments()) {
    if (!schools.has(schoolId)) {
      const page = pageId && getEntry(pageId);
      const path = page && (live ? page.live_path : page.path);
      schools.set(schoolId, { name: school, path, departments: [], programs: [] });
    }
    const [{ name, url }] = context.loadTerms([id]);
    if (url) schools.get(schoolId).departments.push({ name, url });
  }

  const others = [];
  for (const program of queryRecords({ collection: 'program', live, sort: 'name', limit: ALL }).items) {
    const { title, departments, link: url } = program.fields;
    if (departments?.length || !url) continue;
    const school = [...schools.values()].find(({ path }) => path && program.path?.startsWith(`${path}/`));
    (school?.programs ?? others).push({ name: title, url });
  }

  const groups = [...schools.values()]
    .map(({ name, departments, programs }) => ({ name, departments: departments.sort(byName), programs }))
    .filter(({ departments, programs }) => departments.length + programs.length)
    .sort(byName);
  return others.length ? [...groups, { name: 'Interdisciplinary programs', departments: others, programs: [] }] : groups;
}
