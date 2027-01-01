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
  // There is only room for them where the photo isn't above the text.
  const showContact = look === 'beside' || look === 'round';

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
    items: list.items.map(({ title, url, image, jobTitle, departments, email, phone, listText, summary }) => ({
      title,
      level: list.level,
      url,
      image,
      lines: [jobTitle, context.loadTerms(departments?.slice(0, 1))[0]?.name].filter(Boolean),
      ...(showContact && { email, phone }),
      ...(entry.showSummary && (listText ? { html: listText } : { text: summary })),
    })),
  };
}
