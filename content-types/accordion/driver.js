export default function driver(entry, context) {
  const items = (entry.items || []).map((item, index) => ({
    ...item,
    index,
    isOpen: item.openByDefault || false,
  }));

  return {
    ...entry,
    items,
    itemCount: items.length,
    dataAttr: entry.allowMultipleOpen ? 'true' : 'false',
  };
}
