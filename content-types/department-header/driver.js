export default function driver(entry, context) {
  // There is none in a preview of this block by itself.
  const { name, url, menu } = context.loadDepartment?.() || { name: 'Department', url: '/', menu: [] };
  return { ...entry, name, url, menu, menuId: `menu-${context.meta.id}` };
}
