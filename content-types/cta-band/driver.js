export default function driver(entry, context) {
  // A button needs both, so a half-filled one never ships.
  const buttons = (entry.buttons || []).filter(({ label, url }) => label && url);
  const isBeside = !!entry.image && entry.photoPosition === 'beside';
  return { ...entry, background: entry.background || 'brand', buttons, isBeside, isLarge: entry.size === 'large' };
}
