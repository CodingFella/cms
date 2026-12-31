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
    // What shared/item-grid takes
    look: entry.style || 'boxed',
    columns: entry.columns || '3',
    photo: 'wide',
    photoSize: entry.photoSize || 'small',
    items: list.items.map(({ title, url, externalUrl, image, summary, topics, publishDate }) => ({
      title,
      level: list.level,
      url: externalUrl || url,
      image,
      text: summary,
      ...(showDetails && {
        label: context.loadTerms(topics?.slice(0, 1))[0]?.name,
        date: publishDate,
      }),
    })),
  };
}
