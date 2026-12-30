// server/src/media/storage.js
// Where image files live: one folder per image, on this computer's disk. All
// file access goes through here, so moving to a storage bucket changes only this.
//
//   data/media/<id>/full.<ext>     full size
//   data/media/<id>/w<width>.webp  resized copies

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let mediaDir = path.resolve(__dirname, '../../../data/media');

export const getMediaDir = () => mediaDir;

/** Use another folder. Call before createApp, which starts serving it. */
export function setMediaDir(dir) {
  mediaDir = dir;
}

/** Public address of a file. Not /media, which is a screen in the editor. */
export const fileUrl = (id, name) => `/uploads/${id}/${name}`;

export const readFile = (id, name) => fs.promises.readFile(path.join(mediaDir, id, name));

/** Adds files to an image that is stored already, or replaces them. */
export async function addFiles(id, files) {
  for (const { name, bytes } of files) {
    // In one step, so that nobody is served half a file.
    const file = path.join(mediaDir, id, name);
    await fs.promises.writeFile(`${file}.tmp`, bytes);
    await fs.promises.rename(`${file}.tmp`, file);
  }
}

/**
 * Stores a new image: all of its files, or none.
 * @param {{ name: string, bytes: Buffer }[]} files
 */
export async function saveFiles(id, files) {
  await fs.promises.mkdir(path.join(mediaDir, id), { recursive: true });
  try {
    await addFiles(id, files);
  } catch (err) {
    removeFiles(id);
    throw err;
  }
}

export function removeFiles(id) {
  fs.rmSync(path.join(mediaDir, id), { recursive: true, force: true });
}
