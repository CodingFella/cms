/** The title of the page that a link without a text leads to. */
function titleOf(url, context) {
  const path = url.replace(/[?#].*$/s, '').replace(/\/+$/, '') || '/home';
  return path.startsWith('/') ? context.loadEntry('page', path)?.title : undefined;
}

const LARGE = 15; // from here on, a school gets more room in the menu, and columns

const pathOf = (url) => url.replace(/\/+$/, '');

/** All departments and programs by school, with the one that the banner is about marked. */
function menuOf(schools, { path, url } = {}) {
  const mark = (links) =>
    links.map((link) => ({
      ...link,
      current: pathOf(link.url) === path && (url ? 'true' : 'page'),
    }));
  return schools.map(({ name, departments, programs }) => ({
    name,
    departments: mark(departments),
    programs: mark(programs),
    isLarge: departments.length + programs.length >= LARGE,
  }));
}

/**
 * "Department of", if that is what the banner is about. Not above a title such as
 * "Neuroscience Program", so it must be the name of the department.
 */
function kickerOf(schools, title, { path } = {}) {
  const isDepartment = schools.some(({ departments }) =>
    departments.some(({ name, url }) => name === title && pathOf(url) === path),
  );
  return isDepartment ? 'Department of' : '';
}

export default function driver(entry, context) {
  // By itself, as in the preview of a type, it is on no page with headings to link to.
  const section = context.section ?? {
    links: (entry.links || []).map(({ label, url }) =>
      url?.text ? { label: label || url.text, url: '#' } : { label, url },
    ),
    url: null,
    isHeadline: false,
  };
  const forDepartment = entry.style === 'department';
  const schools = forDepartment ? context.loadDepartmentMenu() : [];
  return {
    ...entry,
    forDepartment,
    kicker: entry.kicker || kickerOf(schools, entry.title, context.section),
    schools: entry.departmentMenu ? menuOf(schools, context.section) : [],
    menuId: `departments-${context.meta.id}`,
    titleUrl: section.url,
    isHeadline: section.isHeadline,
    sectionLinks: section.links
      .filter(({ url }) => url)
      .map(({ label, url }) => ({ url, label: label || titleOf(url, context) }))
      .filter(({ label }) => label),
  };
}
