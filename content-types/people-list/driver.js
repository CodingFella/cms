// Two columns as long as each has 20rem, and never a third
const COLUMNS = {
  1: '',
  2: 'grid-cols-[repeat(auto-fill,minmax(min(100%,max(20rem,40%)),1fr))]',
};

export default function driver(entry, context) {
  const list = context.queryList(entry, {
    collection: 'person',
    fields: ['departments', 'groups', 'topics', 'tags'],
    chosen: (entry.chosen || []).map(({ person }) => person),
    count: entry.count || 24,
    sort: 'name',
    name: 'People',
  });

  const isPortraits = entry.style === 'portraits';
  const columns = COLUMNS[entry.columns] || '';
  return {
    ...entry,
    ...list,
    isPortraits,
    hasContact: list.isList || isPortraits,
    // Someone without a photo keeps the space for one, so that all names line up.
    hasPhotos: list.items.some(({ image }) => image),
    gridClass: isPortraits ? `gap-x-6 gap-y-10 ${columns}` : list.isList ? `is-list gap-6 ${columns}` : '',
    items: list.items.map((person) => ({
      ...person,
      department: context.loadTerms(person.departments?.slice(0, 1))[0]?.name,
    })),
  };
}
