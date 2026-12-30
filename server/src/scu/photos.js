// server/src/scu/photos.js
// Photos of the live site, for the pages that seed-scu.js and import-scu.js make.

import path from 'path';
import { importOf, rememberImport } from '../import/records.js';
import { createMedia, getMedia, listMedia, updateMediaAlt } from '../models/media.js';

/**
 * The library's copy of a photo on the live site, fetched the first time. The
 * photos aren't in git, because this repo is public. Without a connection the
 * page is made without its photo.
 * @param {{ url: string, alt: string }} photo
 * @param {{ byName?: boolean }} [options] - Whether a photo of the same file name
 *   will do. Not for people: many photos are called headshot.jpg
 * @returns {Promise<string|undefined>} The image's ID
 */
export async function photoId({ url, alt }, { byName = true } = {}) {
  const filename = path.basename(new URL(url).pathname);
  const known = byName
    ? listMedia({ search: filename }).items.find((m) => m.filename === filename)
    : getMedia(importOf(url)?.target_id);
  if (known) return known.id;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const media = await createMedia({ bytes: Buffer.from(await res.arrayBuffer()), filename });
    updateMediaAlt(media.id, alt);
    rememberImport(url, media.id);
    return media.id;
  } catch (err) {
    console.warn(`Skipped the photo ${url}: ${err.message}`);
    return undefined;
  }
}
