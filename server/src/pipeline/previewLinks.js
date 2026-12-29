// src/pipeline/previewLinks.js

import { getDraftByPath } from '../models/entries.js';

const LINK = /<(a|form)\b([^>]*?)\s(href|action)="([^"]*)"/gi;

/** The preview address for a link, or null if it doesn't lead to a page here. */
function previewUrl(url) {
  if (!url.startsWith('/') || url.startsWith('//')) return null;
  const [, path, rest] = url.match(/^([^?#]*)(.*)$/s);
  // The site root is the page slugged "home", as in api/public.js.
  const page = getDraftByPath(path.replace(/\/+$/, '') || '/home');
  return page && `/preview/page/${page.id}${rest}`;
}

/**
 * Keep someone who clicks around in a preview inside the preview: links to
 * pages lead to their previews, and links that would leave it open in a new tab.
 * @param {string} html - A page rendered in preview mode
 * @returns {string}
 */
export function linkToPreviews(html) {
  return html.replace(LINK, (tag, name, before, attribute, url) => {
    const preview = previewUrl(url);
    if (preview) return `<${name}${before} ${attribute}="${preview}"`;
    if (!/^(https?:|\/)/i.test(url)) return tag; // an anchor, email address, ...
    // First in the tag, because the first of two equal attributes counts.
    return `<${name} target="_blank" rel="noopener"${before} ${attribute}="${url}"`;
  });
}
