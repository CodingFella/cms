// src/cli/resize-media.js
// Run this after adding a width to VARIANT_WIDTHS (media/process.js): it makes that
// size of the images that are in the library already. Running it again does no harm.

import path from 'path';
import { fileURLToPath } from 'url';

import { initDatabase } from '../db/index.js';
import { addMissingCopies } from '../models/media.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

initDatabase(path.resolve(__dirname, '../../../data/cms.db'));
const { added, failed } = await addMissingCopies();
console.log(`Added sizes to ${added} images.`);
for (const { id, message } of failed) console.error(`${id} failed: ${message}`);
if (failed.length > 0) process.exitCode = 1;
