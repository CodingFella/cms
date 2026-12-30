/** Splits "Learn as a whole person" after the part that is in italics. */
function splitTab(tab, italic) {
  const lead = (italic || '').trim();
  return lead && tab.startsWith(lead) ? { lead, rest: tab.slice(lead.length).trim() } : { rest: tab };
}

export default function driver(entry, context) {
  const { id } = context.meta;
  const tabs = [];
  for (const story of entry.items || []) {
    if (!story.heading || !story.tab) continue;
    let tab = tabs.find(({ name }) => name === story.tab);
    if (!tab) {
      const number = tabs.length + 1;
      tab = { name: story.tab, ...splitTab(story.tab, story.tabItalic), key: `${id}-${number}`, stories: [] };
      tabs.push(tab);
    }
    tab.stories.push({ ...story, isQuote: Boolean(story.name), videoTitle: story.videoTitle || story.heading });
  }
  return {
    ...entry,
    tabs,
    videoPlayer: context.siteConfig.videoPlayer,
    level: entry.heading?.level === 'h3' ? 'h4' : 'h3',
  };
}
