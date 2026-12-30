export default function driver(entry, context) {
  const { items, pages } = context.queryList(entry, {
    collection: 'story',
    fields: ['topics', 'departments', 'tags'],
    chosen: (entry.chosen || []).map(({ story }) => story),
    count: entry.count || 6,
  });
  const style = ['list', 'links'].includes(entry.style) ? entry.style : 'cards';

  // Lists from before this setting have no value.
  const showDetails = entry.showDetails !== false;

  return {
    ...entry,
    id: context.meta.id,
    isLinks: style === 'links',
    isList: style === 'list',
    // One level below the block's own heading.
    level: entry.heading?.text ? (entry.heading.level === 'h3' ? 'h4' : 'h3') : 'h2',
    heading: entry.heading?.text ? entry.heading : null,
    name: entry.heading?.text || 'Stories',
    items: items.map((story) => ({
      ...story,
      url: story.externalUrl || story.url,
      ...(showDetails
        ? { topic: context.loadTerms(story.topics?.slice(0, 1))[0]?.name }
        : { publishDate: null }),
    })),
    pages,
    isEmptyPreview: !items.length && context.mode === 'preview',
  };
}
