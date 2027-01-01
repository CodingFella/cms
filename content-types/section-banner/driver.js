/** The title of the page that a link without a text leads to. */
function titleOf(url, context) {
  const path = url.replace(/[?#].*$/s, '').replace(/\/+$/, '') || '/home';
  return path.startsWith('/') ? context.loadEntry('page', path)?.title : undefined;
}

export default function driver(entry, context) {
  // By itself, as in the preview of a type, it is on no page with headings to link to.
  const section = context.section ?? {
    links: (entry.links || []).map(({ label, url }) =>
      url?.text ? { label: label || url.text, url: '#' } : { label, url },
    ),
    url: null,
    isHeadline: false,
  };
  return {
    ...entry,
    titleUrl: section.url,
    isHeadline: section.isHeadline,
    sectionLinks: section.links
      .filter(({ url }) => url)
      .map(({ label, url }) => ({ url, label: label || titleOf(url, context) }))
      .filter(({ label }) => label),
  };
}
