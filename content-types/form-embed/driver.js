const HEIGHTS = { short: 'h-120', medium: 'h-200', tall: 'h-300' };

/** The form's address if it is a real one on https, or null. */
function readUrl(link) {
  try {
    const url = new URL(link);
    return url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

export default function driver(entry, context) {
  const url = readUrl(entry.url);
  // What is in the frame looks like part of this site, so only known services may be.
  const isAllowed = !!url && (context.siteConfig?.formHosts || []).includes(url.hostname);
  return {
    ...entry,
    formUrl: url?.href,
    isEmbedded: isAllowed && !!entry.title,
    linkLabel: entry.linkLabel || 'Open this form on a page of its own',
    height: HEIGHTS[entry.size] || HEIGHTS.medium,
  };
}
