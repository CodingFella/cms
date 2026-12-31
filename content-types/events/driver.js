const DEFAULT_COUNT = 3;
const MAX_COUNT = 12;

/** The address that returns a widget's events, or null for a link that can't be one. */
function widgetOf(link) {
  try {
    const { protocol, origin, pathname } = new URL(link);
    return protocol === 'https:' && /^\/live\/widget\/\d+$/.test(pathname) ? `${origin}${pathname}?format=html` : null;
  } catch {
    return null;
  }
}

export default function driver(entry, context) {
  const count = Number.isInteger(entry.count) ? Math.min(Math.max(entry.count, 1), MAX_COUNT) : DEFAULT_COUNT;
  return {
    ...entry,
    count,
    widget: widgetOf(entry.eventsUrl),
    hasHeading: !!entry.heading?.text,
    eventLevel: entry.heading?.text && entry.heading.level === 'h3' ? 'h4' : 'h3',
  };
}
