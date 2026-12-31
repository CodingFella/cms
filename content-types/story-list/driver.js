const LOOKS = ['boxed', 'framed', 'beside'];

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
  // How shared/item-grid shows them; the style with only links doesn't use it
  const look = !list.isLinks && (LOOKS.includes(entry.style) ? entry.style : 'boxed');

  return {
    ...entry,
    ...list,
    look,
    columns: entry.columns || '3',
    photo: 'wide',
    photoSize: entry.photoSize || 'small',
    items: list.items.map((story) => {
      const url = story.externalUrl || story.url;
      if (!look) return { ...story, url };
      // What shared/item-grid takes
      const { title, image, summary } = story;
      return {
        title,
        level: list.level,
        url,
        image,
        text: summary,
        ...(showDetails && {
          label: context.loadTerms(story.topics?.slice(0, 1))[0]?.name,
          date: story.publishDate,
        }),
      };
    }),
  };
}
