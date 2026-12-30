const MAX_WORDS = 6;

const split = (text) => (text || '').split(',').map((word) => word.trim()).filter(Boolean);

/** Only the address of a site: the script adds the rest. */
function siteOf(link) {
  try {
    const { protocol, origin } = new URL(link);
    return protocol === 'https:' ? origin : null;
  } catch {
    return null;
  }
}

export default function driver(entry, context) {
  const words = split(entry.words).slice(0, MAX_WORDS);
  return {
    ...entry,
    id: context.meta.id,
    words,
    lastWord: words.at(-1),
    hoverWords: split(entry.hoverWords).join(','),
    site: siteOf(entry.siteUrl),
    storyLevel: entry.heading?.level === 'h3' ? 'h4' : 'h3',
    slots: ['left', 'center', 'right'],
  };
}
