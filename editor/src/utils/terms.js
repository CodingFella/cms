// editor/src/utils/terms.js

/**
 * Terms in the order a tree shows them, each with its place in it.
 * @param {Object[]} terms - From the server, by name
 * @returns {Object[]} The same terms with `depth` and `path`, e.g.
 *   "Ethics > AI ethics"
 */
export function inTreeOrder(terms) {
  const below = Map.groupBy(terms, (term) => term.parent_id);
  const walk = (parentId, depth, above) =>
    (below.get(parentId) || []).flatMap((term) => {
      const path = above ? `${above} > ${term.name}` : term.name;
      return [{ ...term, depth, path }, ...walk(term.id, depth + 1, path)];
    });
  return walk(null, 0, '');
}

/** The ids of a term and of all terms below it. */
export function withTermsBelow(id, terms) {
  const children = terms.filter((term) => term.parent_id === id);
  return [id, ...children.flatMap((child) => withTermsBelow(child.id, terms))];
}
