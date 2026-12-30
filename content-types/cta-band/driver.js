export default function driver(entry, context) {
  // A button needs both, so a half-filled one never ships.
  const buttons = (entry.buttons || []).filter(({ label, url }) => label && url);
  return { ...entry, background: entry.background || 'brand', buttons };
}
