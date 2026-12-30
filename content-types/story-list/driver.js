export default function driver(entry, context) {
  const list = context.queryList(entry, {
    collection: 'story',
    fields: ['topics', 'departments', 'tags'],
    chosen: (entry.chosen || []).map(({ story }) => story),
    count: entry.count || 6,
    name: 'Stories',
  });
  // Lists from before this setting have no value.
  const showDetails = entry.showDetails !== false;

  return {
    ...entry,
    ...list,
    items: list.items.map((story) => ({
      ...story,
      url: story.externalUrl || story.url,
      ...(showDetails
        ? { topic: context.loadTerms(story.topics?.slice(0, 1))[0]?.name }
        : { publishDate: null }),
    })),
  };
}
