// server/src/media/process.js
// Turns an upload into the files that get published. Nothing of the original
// file is kept, because phone photos carry the place they were taken.

import sharp from 'sharp';

/** Largest upload accepted, in bytes. */
export const MAX_BYTES = 20 * 1024 * 1024;

// A small file can claim huge dimensions, and decoding needs about 3 bytes per
// pixel, so this is checked before decoding.
const MAX_PIXELS = 100_000_000;

/** Widths of the resized WebP copies that srcset offers. */
export const VARIANT_WIDTHS = [480, 768, 960, 1600, 2400];
export const LARGEST_COPY = Math.max(...VARIANT_WIDTHS);

// Memory matters more than speed here: don't keep decoded images around.
sharp.cache(false);

/** The upload can't be used. `message` is written for the editor. */
export class MediaError extends Error {
  constructor(message) {
    super(message);
    this.name = 'MediaError';
  }
}

/**
 * The image format, read from the file itself: names and content types can lie.
 * SVG is left out on purpose. It can hold scripts, and these files are public.
 * @param {Buffer} bytes
 * @returns {'jpg'|'png'|'webp'|'gif'|null}
 */
function detectFormat(bytes) {
  const ascii = (from, to) => bytes.toString('latin1', from, to);
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  if (ascii(0, 8) === '\x89PNG\r\n\x1a\n') return 'png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
  if (['GIF87a', 'GIF89a'].includes(ascii(0, 6))) return 'gif';
  return null;
}

/**
 * WebP copies of a still image: in each of VARIANT_WIDTHS below its own, and in its
 * own, so that pages don't need the full-size file. That last one is left out if it
 * would be larger, as for some logos.
 * @param {Buffer} bytes
 * @param {{ width: number, size: number }} full - The full-size file
 * @param {number[]} [existing] - Widths that it has already
 * @returns {Promise<{ widths: number[], files: { name: string, bytes: Buffer }[] }>}
 */
async function makeCopies(bytes, full, existing = []) {
  const wanted = VARIANT_WIDTHS.filter((w) => w < full.width);
  if (full.width <= LARGEST_COPY) wanted.push(full.width);

  const widths = [];
  const files = [];
  for (const width of wanted.filter((w) => !existing.includes(w))) {
    const data = await sharp(bytes, { limitInputPixels: MAX_PIXELS })
      .rotate()
      .keepIccProfile()
      .resize({ width })
      .webp({ quality: 75 })
      .toBuffer();
    if (width === full.width && data.length >= full.size) continue;
    widths.push(width);
    files.push({ name: `w${width}.webp`, bytes: data });
  }
  return { widths, files };
}

/**
 * The copies that a stored image lacks, after the sizes above have changed.
 * @param {Buffer} bytes - Its full-size file
 * @param {number[]} existing - The widths it has
 */
export async function missingCopies(bytes, existing) {
  const { width, pages = 1 } = await sharp(bytes, { limitInputPixels: MAX_PIXELS }).metadata();
  if (pages > 1) return { widths: [], files: [] };
  return makeCopies(bytes, { width, size: bytes.length }, existing);
}

async function convert(bytes, format) {
  const open = (options) => sharp(bytes, { limitInputPixels: MAX_PIXELS, ...options });
  // Reads the header only. No limit here, to tell "too big" from "damaged".
  const { width, height, pages = 1 } = await open({ limitInputPixels: false }).metadata();
  if (width * height * pages > MAX_PIXELS) {
    throw new MediaError('This image has too many pixels. The limit is 100 megapixels');
  }

  // sharp drops all metadata unless told otherwise. rotate() first applies the
  // orientation stored there; the color profile is kept so colors don't shift.
  const upright = () => open().rotate().keepIccProfile();

  const files = [];
  const full = { width, height };
  if (format === 'gif') {
    // Kept as it is: GIFs hold no camera data, and converting one loses quality.
    await open({ animated: true }).stats(); // throws if the file is damaged
    files.push({ name: 'full.gif', bytes });
  } else if (pages > 1) {
    const data = await open({ animated: true }).keepIccProfile().webp({ quality: 90 }).toBuffer();
    files.push({ name: 'full.webp', bytes: data });
  } else {
    const encoded = {
      jpg: () => upright().jpeg({ quality: 90, mozjpeg: true }),
      png: () => upright().png({ adaptiveFiltering: true }),
      webp: () => upright().webp({ quality: 90 }),
    }[format]();
    const { data, info } = await encoded.toBuffer({ resolveWithObject: true });
    full.width = info.width;
    full.height = info.height;
    files.push({ name: `full.${format}`, bytes: data });
  }

  // A resized copy of an animation would stand still.
  const size = files[0].bytes.length;
  const copies =
    pages > 1 ? { widths: [], files: [] } : await makeCopies(bytes, { width: full.width, size });
  return {
    ...full,
    extension: format,
    size,
    widths: copies.widths,
    files: [...files, ...copies.files],
  };
}

// One image at a time, or a few phone photos at once could exhaust the memory.
let last = Promise.resolve();

/**
 * @param {Buffer} bytes - The uploaded file
 * @returns {Promise<{ width: number, height: number, extension: string,
 *   size: number, widths: number[], files: { name: string, bytes: Buffer }[] }>}
 *   `files` starts with the full-size image; `widths` lists the resized copies
 * @throws {MediaError}
 */
export async function processImage(bytes) {
  const format = detectFormat(bytes);
  if (!format) throw new MediaError('Use a JPEG, PNG, WebP or GIF image');

  const result = last.then(() => convert(bytes, format));
  last = result.catch(() => {});
  try {
    return await result;
  } catch (err) {
    if (err instanceof MediaError) throw err;
    throw new MediaError('This image is damaged and could not be read');
  }
}
