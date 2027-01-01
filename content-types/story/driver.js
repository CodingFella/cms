export default function driver(entry, context) {
  const load = (collection, ids) =>
    ids.length ? context.queryRecords({ collection, ids, limit: ids.length }).items : [];
  const authors = load('person', (entry.authors || []).map(({ person }) => person).filter(Boolean));
  const names = [
    ...authors.map(({ title, url }) => ({ name: title, url })),
    ...(entry.byline ? [{ name: entry.byline }] : []),
  ];

  const position = entry.photoPosition || 'right';
  const showPhoto = !!entry.image && position !== 'none';
  const isPhotoRight = showPhoto && position === 'right';

  return {
    ...entry,
    showPhoto,
    isPhotoRight,
    photoSizes: isPhotoRight ? '(min-width: 62rem) 24rem, (min-width: 40rem) 50vw, 100vw' : undefined,
    id: context.meta.id,
    names: names.map((name, i) => ({
      ...name,
      before: i === 0 ? '' : i === names.length - 1 ? ' and ' : ', ',
    })),
    // Without a page to go to, a topic is only there for lists.
    topics: context.loadTerms(entry.topics).filter(({ url }) => url),
    related: load('story', (entry.related || []).map(({ story }) => story).filter(Boolean)).map(
      (story) => ({ ...story, url: story.externalUrl || story.url }),
    ),
    externalSite: entry.externalUrl && URL.canParse(entry.externalUrl)
      ? new URL(entry.externalUrl).hostname.replace(/^www\./, '')
      : null,
  };
}
