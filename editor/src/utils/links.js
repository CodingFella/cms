// editor/src/utils/links.js
// The URLs of links in texts: a path for pages of this site, else a full address.

const EMAIL = /^[^\s@/:]+@[^\s@/:]+\.[a-z]{2,}$/i;
const DOMAIN = /^([\w-]+\.)+[a-z]{2,}([/?#:]\S*)?$/i;

/**
 * The URL that typed or pasted text stands for, or null if it is only words.
 * @param {string} text
 */
export function toHref(text) {
  const url = text.trim();
  if (/^(https?:\/\/|mailto:|tel:)\S+$/i.test(url) || /^[/#]\S*$/.test(url)) return url;
  if (EMAIL.test(url)) return `mailto:${url}`;
  if (DOMAIN.test(url)) return `https://${url}`;
  return null;
}

/** Whether a URL is meant to be a page of this site, and not a file. */
export const isPageUrl = (url) => /^\/(?!\/|uploads\/|assets\/)/.test(url);

/**
 * What to call the place that a URL leads to, when it isn't a page of this site.
 * @param {string} url
 * @returns {{ name: string, address: string }}
 */
export function describeUrl(url) {
  const [, scheme, rest] = url.match(/^(mailto|tel):(.*)$/i) || [];
  if (scheme) return { name: scheme.toLowerCase() === 'tel' ? 'Phone' : 'Email', address: rest };
  if (url.startsWith('#')) return { name: 'Place on this page', address: url };
  if (/^\/(uploads|assets)\//.test(url)) return { name: 'File', address: url };
  const host = url.match(/^(?:https?:)?\/\/([^/?#]+)/i)?.[1];
  return { name: host ? host.replace(/^www\./, '') : 'Unknown address', address: url };
}
