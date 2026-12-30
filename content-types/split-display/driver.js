export default function driver(entry, context) {
  const items = (entry.items || []).map((item, index) => ({
    ...item,
    hasLink: Boolean(item.linkLabel && item.linkUrl),
    isPhotoRight: index % 2 === 1,
  }));
  return { ...entry, items, isPlain: entry.style === 'plain' };
}
