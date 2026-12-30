export default function driver(entry, context) {
  const isBeside = !!entry.image && entry.photoPosition === 'beside';
  return {
    ...entry,
    background: entry.background || 'brand',
    isBeside,
    // With a photo behind it, the band is always large.
    isLarge: !isBeside && (!!entry.image || entry.size === 'large'),
  };
}
