export default function driver(entry, context) {
  const list = context.queryList(entry, {
    collection: 'person',
    fields: ['departments', 'groups', 'topics', 'tags'],
    chosen: (entry.chosen || []).map(({ person }) => person),
    count: entry.count || 24,
    sort: 'name',
    name: 'People',
  });

  return {
    ...entry,
    ...list,
    items: list.items.map((person) => ({
      ...person,
      department: context.loadTerms(person.departments?.slice(0, 1))[0]?.name,
    })),
  };
}
