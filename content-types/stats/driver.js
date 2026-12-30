export default function driver(entry, context) {
  // A number means nothing without its label, so a half-filled one never ships.
  return { ...entry, items: (entry.items || []).filter(({ number, label }) => number && label) };
}
