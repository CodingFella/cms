import { nameWithTitles, shortYear } from '../person/name.js';

export default function driver(entry, context) {
  const list = context.queryList(entry, {
    collection: 'person',
    fields: ['departments', 'groups', 'topics', 'tags'],
    chosen: (entry.chosen || []).map(({ person }) => person),
    count: entry.count || 24,
    sort: 'name',
    name: 'People',
  });
  const look = entry.style || 'boxed';
  const show = new Set(entry.show || ['nameDetails', 'classYear', 'jobTitle', 'department']);

  const nameOf = (person) =>
    [
      show.has('nameDetails') ? nameWithTitles(person) : person.title,
      show.has('classYear') && shortYear(person.classYear),
    ]
      .filter(Boolean)
      .join(' ');

  /** Someone's department, unless the list is on one of its own pages. */
  const departmentOf = (ids) => {
    const { name, url } = context.loadTerms(ids?.slice(0, 1))[0] || {};
    return url && `${context.pagePath}/`.startsWith(`${url}/`) ? null : name;
  };

  return {
    ...entry,
    ...list,
    // What shared/item-grid takes
    look,
    columns: entry.columns || '3',
    photo: 'square',
    photoSize: entry.photoSize || 'small',
    // Everyone without a photo gets the same picture, if the site has one.
    noPhoto: context.siteConfig?.personPhoto,
    items: list.items.map((person) => ({
      title: nameOf(person),
      level: list.level,
      url: person.url,
      image: person.image,
      lines: [
        show.has('jobTitle') && person.jobTitle,
        show.has('department') && departmentOf(person.departments),
      ].filter(Boolean),
      email: show.has('email') && person.email,
      phone: show.has('phone') && person.phone,
      office: show.has('office') && person.office,
      // Not both: the text is there to replace the summary.
      ...(show.has('text') && (person.listText ? { html: person.listText } : { text: person.summary })),
    })),
  };
}
