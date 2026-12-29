export default function driver(entry, context) {
  const { items, pages } = context.queryList(entry, {
    collection: 'person',
    fields: ['departments', 'groups', 'topics', 'tags'],
    chosen: (entry.chosen || []).map(({ person }) => person),
    count: entry.count || 24,
    sort: 'name',
  });
  const style = ['list', 'links'].includes(entry.style) ? entry.style : 'cards';

  return {
    ...entry,
    id: context.meta.id,
    style,
    isLinks: style === 'links',
    isList: style === 'list',
    // One level below the block's own heading.
    level: entry.heading?.text ? (entry.heading.level === 'h3' ? 'h4' : 'h3') : 'h2',
    heading: entry.heading?.text ? entry.heading : null,
    name: entry.heading?.text || 'People',
    items: items.map((person) => ({
      ...person,
      department: context.loadTerms(person.departments?.slice(0, 1))[0]?.name,
    })),
    pages,
    isEmptyPreview: !items.length && context.mode === 'preview',
  };
}
