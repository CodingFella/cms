// server/src/models/media.js
// Data access for the media library.

import { all, generateId, get, run } from '../db/index.js';
import { LARGEST_COPY, missingCopies, processImage } from '../media/process.js';
import { addFiles, fileUrl, readFile, removeFiles, saveFiles } from '../media/storage.js';
import { isPublishable } from './entries.js';

/** Alt text is read aloud, so it is kept short. */
export const MAX_ALT_LENGTH = 250;

// Big enough for most layouts, and far smaller than a phone photo.
const DEFAULT_WIDTH = 1600;

/**
 * @typedef {Object} Media
 * @property {string} id - e.g. "med_a1b2c3"; what an image field stores
 * @property {string} filename
 * @property {string} alt
 * @property {number} size - Bytes of the full-size file
 * @property {number} width
 * @property {number} height
 * @property {string} url - Full-size file
 * @property {string} src - Default file for a page
 * @property {string|null} srcset - Sizes to choose from, or null if there is only one
 * @property {string} thumbnail - Smallest file
 * @property {string} created_at
 * @property {string} updated_at
 */

/** @returns {Media} */
function parseMedia({ extension, variant_widths, ...row }) {
  const url = fileUrl(row.id, `full.${extension}`);
  const copies = JSON.parse(variant_widths).map((width) => ({
    width,
    url: fileUrl(row.id, `w${width}.webp`),
  }));
  // The full-size file is only for images without a copy in their own width. Past the
  // largest copy it can be many megabytes, and sharp screens would pick it.
  const isCovered = row.width > LARGEST_COPY || copies.at(-1)?.width === row.width;
  const sizes = isCovered ? copies : [...copies, { width: row.width, url }];
  return {
    ...row,
    url,
    src: copies.findLast((copy) => copy.width <= DEFAULT_WIDTH)?.url ?? url,
    srcset: copies.length ? sizes.map((f) => `${f.url} ${f.width}w`).join(', ') : null,
    thumbnail: copies[0]?.url ?? url,
  };
}

/**
 * What an image field holds in the preview of a content type, until someone picks
 * another. It isn't in the library.
 */
export const SAMPLE_IMAGE = {
  id: 'sample-image',
  sample: true,
  filename: 'Sample photo',
  alt: 'Sample photo',
  width: 1600,
  height: 1067,
  url: '/assets/images/sample-photo.svg',
  src: '/assets/images/sample-photo.svg',
  srcset: null,
  thumbnail: '/assets/images/sample-photo.svg',
};

/** @returns {Media|null} */
export function getMedia(id) {
  if (id === SAMPLE_IMAGE.id) return SAMPLE_IMAGE;
  const row = typeof id === 'string' && get('SELECT * FROM media WHERE id = ?', [id]);
  return row ? parseMedia(row) : null;
}

/**
 * Newest first.
 * @param {{ search?: string, limit?: number, offset?: number }} [options] -
 *   `search` looks in the file name and alt text
 * @returns {{ items: Media[], total: number }}
 */
export function listMedia({ search = '', limit = 48, offset = 0 } = {}) {
  // Escaped, so % and _ in a file name match themselves.
  const like = `%${search.trim().replace(/[\\%_]/g, '\\$&')}%`;
  const where = "WHERE filename LIKE ? ESCAPE '\\' OR alt LIKE ? ESCAPE '\\'";
  const rows = all(
    `SELECT * FROM media ${where} ORDER BY created_at DESC, rowid DESC LIMIT ? OFFSET ?`,
    [like, like, limit, offset],
  );
  const { total } = get(`SELECT COUNT(*) AS total FROM media ${where}`, [like, like]);
  return { items: rows.map(parseMedia), total };
}

/**
 * Process and store an uploaded image.
 * @param {{ bytes: Buffer, filename: string }} input
 * @returns {Promise<Media>}
 * @throws {MediaError} if the file isn't a usable image
 */
export async function createMedia({ bytes, filename }) {
  const image = await processImage(bytes);
  const id = generateId('med');
  const now = new Date().toISOString();

  await saveFiles(id, image.files);
  try {
    run(
      `INSERT INTO media (id, filename, extension, size, width, height, variant_widths, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        filename,
        image.extension,
        image.size,
        image.width,
        image.height,
        JSON.stringify(image.widths),
        now,
        now,
      ],
    );
  } catch (err) {
    removeFiles(id);
    throw err;
  }
  return getMedia(id);
}

/**
 * Gives images that were uploaded before the sizes in process.js changed the copies
 * that they lack.
 * @param {{ again?: boolean }} [options] - `again` also replaces the copies they have,
 *   after a change of quality. Browsers that have an old one keep it, which is fine:
 *   it shows the same.
 * @returns {Promise<{ changed: number, failed: { id: string, message: string }[] }>}
 */
export async function addMissingCopies({ again = false } = {}) {
  let changed = 0;
  const failed = [];
  for (const { id, extension, variant_widths } of all('SELECT id, extension, variant_widths FROM media')) {
    try {
      const existing = again ? [] : JSON.parse(variant_widths);
      const { widths, files } = await missingCopies(await readFile(id, `full.${extension}`), existing);
      if (widths.length === 0) continue;
      await addFiles(id, files);
      const sorted = [...existing, ...widths].sort((a, b) => a - b);
      run('UPDATE media SET variant_widths = ? WHERE id = ?', [JSON.stringify(sorted), id]);
      changed += 1;
    } catch (err) {
      failed.push({ id, message: err.message });
    }
  }
  return { changed, failed };
}

/** @returns {Media|null} null if there is no such image */
export function updateMediaAlt(id, alt) {
  run('UPDATE media SET alt = ?, updated_at = ? WHERE id = ?', [
    alt.trim(),
    new Date().toISOString(),
    id,
  ]);
  return getMedia(id);
}

/**
 * The pages and layouts that show an image, live or in their draft.
 *
 * Works upwards: from the entries that mention the image, to the ones that
 * mention those blocks, until it reaches a page or layout. A block that was
 * taken off its page is still in the database, but nothing mentions it.
 *
 * @param {string} id
 * @returns {{ id: string, entry_type: string, title: string }[]}
 */
export function mediaUsage(id) {
  const found = new Map();
  const seen = new Set();
  const queue = [id];

  while (queue.length > 0) {
    const target = queue.pop();
    if (seen.has(target)) continue;
    seen.add(target);
    const rows = all(
      `SELECT e.id, e.entry_type, e.collection, e.fields FROM entries e
       LEFT JOIN revisions r ON r.id = e.approved_revision_id
       WHERE e.deleted_at IS NULL AND (instr(e.fields, ?) OR instr(r.fields, ?))`,
      [`"${target}"`, `"${target}"`],
    );
    for (const row of rows) {
      if (isPublishable(row)) {
        const { title, name } = JSON.parse(row.fields);
        found.set(row.id, { id: row.id, entry_type: row.entry_type, collection: row.collection, title: title || name || 'Untitled' });
      } else {
        queue.push(row.id);
      }
    }
  }
  return [...found.values()].sort((a, b) => a.title.localeCompare(b.title));
}

/** Delete an image and its files. Callers check mediaUsage first. */
export function deleteMedia(id) {
  const { changes } = run('DELETE FROM media WHERE id = ?', [id]);
  if (changes > 0) removeFiles(id);
  return changes > 0;
}
