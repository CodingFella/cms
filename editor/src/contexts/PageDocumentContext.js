// editor/src/contexts/PageDocumentContext.js

import { createContext, useContext } from 'react';

/**
 * What an embedded block's card needs from the page document. Tiptap renders
 * the cards itself, so props can't reach them.
 * { getEmbed(key, type), changeEmbed(key, fields), collapsed: { [key]: true },
 *   setCollapsed(key, value), order: string[], editable }
 */
export const PageDocumentContext = createContext(null);

export function usePageDocumentContext() {
  return useContext(PageDocumentContext);
}
