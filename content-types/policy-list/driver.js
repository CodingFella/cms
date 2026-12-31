import path from 'node:path';

const ALPHABET = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const ALL = 500; // the most policies on one page, when it shows all of them
const byName = (a, b) => a.name.localeCompare(b.name);

/** Items in groups by the name that `nameOf` gives each, in the order of the names. */
function groupItems(items, nameOf) {
  const groups = Map.groupBy(items, nameOf);
  return [...groups].map(([name, items]) => ({ name, items })).sort(byName);
}

/** The categories that the items have, with how many each has. */
function countCategories(items) {
  const found = new Map();
  for (const { slug, name } of items.flatMap(({ categories }) => categories)) {
    const { count = 0 } = found.get(slug) || {};
    found.set(slug, { slug, name, count: count + 1 });
  }
  return [...found.values()].sort(byName);
}

export default function driver(entry, context) {
  const isGrouped = entry.groupBy === 'area' || entry.groupBy === 'letter';
  const isIndex = isGrouped || !!entry.filters;
  const list = context.queryList(isIndex ? { ...entry, paging: false } : entry, {
    collection: 'policy',
    fields: ['areas', 'categories', 'departments'],
    chosen: (entry.chosen || []).map(({ policy }) => policy),
    count: isIndex ? ALL : entry.count || 24,
    sort: 'name',
    name: 'Policies',
  });

  const items = list.items.map((policy) => {
    const title = policy.listTitle || policy.title;
    // The page that a policy is below can show those of one category.
    const index = path.posix.dirname(policy.url);
    const categories = context
      .loadTerms(policy.categories)
      .map(({ name, slug }) => ({ name, slug, url: `${index}?category=${slug}` }));
    return {
      ...policy,
      title,
      categories,
      categoryNames: categories.map(({ name }) => name).join(', '),
      categorySlugs: categories.map(({ slug }) => slug).join(' '),
      letter: title.trim().charAt(0).toUpperCase(),
      // What the keywords filter looks through
      words: [title, policy.title, policy.keywords, ...categories.map(({ name }) => name)]
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
    };
  });
  if (!isIndex || !items.length) return { ...entry, ...list, items };

  const byLetter = entry.groupBy === 'letter';
  const areaOf = ({ areas }) => context.loadTerms(areas)[0]?.name || 'Other';
  const below = list.level === 'h2' ? 'h3' : 'h4';
  return {
    ...entry,
    ...list,
    items,
    isIndex,
    isGrouped,
    groups: isGrouped ? groupItems(items, byLetter ? ({ letter }) => letter : areaOf) : [{ items }],
    groupLevel: list.level,
    level: isGrouped ? below : list.level,
    byLetter,
    options: byLetter
      ? ALPHABET.map((name) => ({
          name,
          slug: name.toLowerCase(),
          count: items.filter(({ letter }) => letter === name).length,
        }))
      : countCategories(items),
  };
}
