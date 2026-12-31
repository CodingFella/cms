export default function driver(entry, context) {
  // Shown unless someone turned it off.
  return { ...entry, hideTitle: entry.showTitle === false };
}
