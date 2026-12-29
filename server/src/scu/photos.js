// server/src/scu/photos.js
// Photos of the live site, for the pages that seed-scu.js and import-scu.js make.

import path from 'path';
import { createMedia, listMedia, updateMediaAlt } from '../models/media.js';

/**
 * The library's copy of a photo on the live site, fetched the first time. The
 * photos aren't in git, because this repo is public. Without a connection the
 * page is made without its photo.
 * @returns {Promise<string|undefined>} The image's ID
 */
export async function photoId({ url, alt }) {
  const filename = path.basename(url);
  const known = listMedia({ search: filename }).items.find((m) => m.filename === filename);
  if (known) return known.id;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const media = await createMedia({ bytes: Buffer.from(await res.arrayBuffer()), filename });
    updateMediaAlt(media.id, alt);
    return media.id;
  } catch (err) {
    console.warn(`Skipped the photo ${url}: ${err.message}`);
    return undefined;
  }
}
