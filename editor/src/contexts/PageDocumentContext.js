// editor/src/contexts/PageDocumentContext.js

import { createContext, useContext } from 'react';

/**
 * What an embedded block's card needs from its document: a page's, or that of a content
 * field. Tiptap renders the cards itself, so props can't reach them.
 * { pageId, byName: content types by name, flat: see BlockCard, isDragging(): whether
 *   something of this document is being dragged, getEmbed(key, type), changeEmbed(key, fields), collapsed: { [key]: true },
 *   setCollapsed(key, value), editable, openMenu: key of the block whose menu is
 *   open, setOpenMenu(key, open), canMoveBlock(key, direction),
 *   moveBlock(key, direction), removeBlock(key, name, byTouch),
 *   headings: of a page's document, { list(): see headingsOf in server/src/headings.js,
 *   find(link): the one that a link means, toLink(position in the list): the link to one },
 *   hasSidebar, fullWidthOf(pos): see fullWidthAction, toggleFullWidth(pos),
 *   backgrounds: [{ value, label, color }], setBlockBackground(key, value) }
 */
export const PageDocumentContext = createContext(null);

export function usePageDocumentContext() {
  return useContext(PageDocumentContext);
}
