// editor/src/utils/navigation.js

/**
 * Where a page stands in the navigation of its section. Mirrors what
 * buildSectionMenu on the server leaves out.
 *
 * @param {Object}   page
 * @param {Object[]} above - The pages above it, top first
 * @returns {{ section?: Object, hiddenBy?: Object, listed: boolean }}
 *   section: the nearest page above that starts navigation; hiddenBy: the page
 *   between the two that hides this one too
 */
export function navigationState(page, above) {
  const start = above.findLastIndex(({ fields }) => fields?.sectionMenu);
  if (start === -1) return { listed: false };
  const hiddenBy = above.slice(start + 1).find(({ fields }) => fields?.hideFromMenu);
  return { section: above[start], hiddenBy, listed: !hiddenBy && !page.fields?.hideFromMenu };
}
