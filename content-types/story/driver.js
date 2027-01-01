const OPENING = 120; // so many letters tell whether the text has the summary

export default function driver(entry, context) {
  const load = (collection, ids) =>
    ids.length ? context.queryRecords({ collection, ids, limit: ids.length }).items : [];
  const authors = load('person', (entry.authors || []).map(({ person }) => person).filter(Boolean));
  const names = [
    ...authors.map(({ title, url }) => ({ name: title, url })),
    ...(entry.byline ? [{ name: entry.byline }] : []),
  ];

  // Many texts open with the words of the summary, which then don't show twice.
  const plain = (html) => html.replace(/<[^>]*>/g, ' ').replace(/&#?\w+;/g, ' ').replace(/\W+/g, ' ').trim().toLowerCase();
  const opening = (entry.body || [])
    .slice(0, 2)
    .map(({ row }) => context.loadEntry('rich-text-section', row[0]?.blockId)?.body || '')
    .join(' ');
  const summary = plain(entry.summary || '').slice(0, OPENING);
  const isRepeated = !!summary && plain(opening).slice(0, summary.length + OPENING).includes(summary);

  return {
    ...entry,
    summary: isRepeated ? '' : entry.summary,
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
