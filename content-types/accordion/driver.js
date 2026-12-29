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
    // Browsers keep only one <details> open among those that share a name.
    groupName: entry.allowMultipleOpen ? null : `accordion-${context.meta.id}`,
    // Makes no sense when only one section may be open, or there is only one.
    showToggleAll: Boolean(entry.allowMultipleOpen) && items.length > 1,
  };
}
