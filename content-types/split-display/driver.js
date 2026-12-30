const LINK_CLASSES = { primary: 'btn', secondary: 'btn btn-secondary', tertiary: 'btn btn-tertiary' };

export default function driver(entry, context) {
  const items = (entry.items || []).map((item, index) => ({
    ...item,
    hasLink: Boolean(item.linkLabel && item.linkUrl),
    linkClass: LINK_CLASSES[item.linkStyle] || LINK_CLASSES.tertiary,
    isPhotoRight: index % 2 === 1,
  }));
  return { ...entry, items, isPlain: entry.style === 'plain' };
}
