export default function driver(entry, context) {
  return {
    ...entry,
    id: context.meta.id,
    termLabel: entry.termLabel || 'Term',
    definitionLabel: entry.definitionLabel || 'Definition',
    items: (entry.items || []).filter(({ term, definition }) => term && definition),
  };
}
