export default function driver(entry, context) {
  // There is none in a preview of this block by itself.
  const { name, url, logo, menu, links } = context.loadDepartment?.() || {
    name: 'Department',
    url: '/',
    menu: [],
    links: [],
  };
  const utilityLinks = [...links.map((link) => ({ ...link, isOwn: true })), ...(entry.utilityLinks || [])];
  return { ...entry, utilityLinks, name, url, logo, menu, menuId: `menu-${context.meta.id}` };
}
