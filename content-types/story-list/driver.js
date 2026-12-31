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
  // How shared/item-grid shows them; the other styles don't use it
  const look = !list.isList && !list.isLinks && (entry.style === 'framed' ? 'framed' : 'boxed');

  return {
    ...entry,
    ...list,
    look,
    columns: entry.columns || '3',
    photo: 'wide',
    items: list.items.map((story) => {
      const url = story.externalUrl || story.url;
      const topic = showDetails && context.loadTerms(story.topics?.slice(0, 1))[0]?.name;
      const publishDate = showDetails ? story.publishDate : null;
      if (!look) return { ...story, url, topic, publishDate };
      // What shared/item-grid takes
      const { title, image, summary } = story;
      return { title, level: list.level, url, image, label: topic, date: publishDate, text: summary };
    }),
  };
}
