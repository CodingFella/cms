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

/** @param {{ name: string, bytes: Buffer }[]} files */
export async function saveFiles(id, files) {
  const dir = path.join(mediaDir, id);
  await fs.promises.mkdir(dir, { recursive: true });
  try {
    for (const { name, bytes } of files) {
      await fs.promises.writeFile(path.join(dir, name), bytes);
    }
  } catch (err) {
    removeFiles(id);
    throw err;
  }
}

export function removeFiles(id) {
  fs.rmSync(path.join(mediaDir, id), { recursive: true, force: true });
}
