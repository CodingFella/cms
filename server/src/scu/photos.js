// server/src/scu/photos.js
// Photos of the live site, for the pages that seed-scu.js and import-scu.js make.

import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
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
    let bytes = Buffer.from(await res.arrayBuffer());
    // Only the first picture of a GIF: visitors can't pause one that moves (WCAG 2.2.2).
    if (/\.gif$/i.test(filename)) bytes = await sharp(bytes).png().toBuffer();
    const media = await createMedia({ bytes, filename });
    updateMediaAlt(media.id, alt);
    rememberImport(url, media.id);
    return media.id;
  } catch (err) {
    console.warn(`Skipped the photo ${url}: ${err.message}`);
    return undefined;
  }
}

/**
 * The library's copy of a school's logo. On the live site it is a character of an
 * icon font, so lockups/ has a picture of each, with a transparent background.
 * @param {string} logo - Its name there, such as "college-of-arts-and-sciences"
 * @param {string} name - What it says, for its alternative text
 * @returns {Promise<string|undefined>} The image's ID
 */
export async function lockupId(logo, name) {
  const filename = `${logo}.png`;
  const known = listMedia({ search: filename }).items.find((m) => m.filename === filename);
  if (known) return known.id;
  const bytes = await fs.readFile(new URL(`lockups/${filename}`, import.meta.url)).catch(() => null);
  if (!bytes) {
    console.warn(`Skipped the logo of ${name}: there is no lockups/${filename}`);
    return undefined;
  }
  const media = await createMedia({ bytes, filename });
  updateMediaAlt(media.id, `Santa Clara ${name}`);
  return media.id;
}
