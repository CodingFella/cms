// editor/src/components/fields/richTextLists.js
//
// List-style logic for RichTextField, in its own module so the component file
// keeps a single component export (React Fast Refresh) and the pure pieces
// are unit-testable.

import { BulletList } from '@tiptap/extension-list';

// Marker order for depth-based defaults AND the picker's explicit values.
export const MARKER_CYCLE = ['disc', 'circle', 'square'];

// BulletList with a switchable marker. `null` means "auto": the depth-cycled
// default below, serialized as an attribute-free <ul>. An explicit marker
// travels as a class (list-disc / list-circle / list-square), which must stay
// on the sanitizer's allowlist (server/src/sanitize.js).
export const MarkerBulletList = BulletList.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      marker: {
        default: null,
        parseHTML: (el) =>
          MARKER_CYCLE.find((m) => el.classList.contains(`list-${m}`)) || null,
        renderHTML: (attrs) => (attrs.marker ? { class: `list-${attrs.marker}` } : {}),
      },
    };
  },
});

/**
 * The marker a bullet list shows when no explicit one is set: defaults cycle
 * with list nesting depth, Docs-style (disc, then circle, then square,
 * wrapping back to disc). Any list ancestor advances the cycle - ol too -
 * matching how the UA stylesheet counts nesting.
 *
 * Must mirror the depth CSS in index.css and assets/css/components.css; that CSS
 * stops cycling past six list ancestors (deeper stays square), hence the
 * clamp.
 *
 * @param {import('@tiptap/pm/state').Selection} selection
 * @returns {string|null} marker name, or null when not inside a bullet list
 */
export function defaultBulletMarker(selection) {
  const { $from } = selection;

  let bulletDepth = -1;
  for (let d = $from.depth; d >= 0; d--) {
    if ($from.node(d).type.name === 'bulletList') {
      bulletDepth = d;
      break;
    }
  }
  if (bulletDepth === -1) return null;

  let listsAbove = 0;
  for (let d = 0; d < bulletDepth; d++) {
    const name = $from.node(d).type.name;
    if (name === 'bulletList' || name === 'orderedList') listsAbove++;
  }
  return MARKER_CYCLE[Math.min(listsAbove, 5) % MARKER_CYCLE.length];
}
