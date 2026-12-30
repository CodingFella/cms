// src/cli/resize-media.js
// Run this after a change to the copies that media/process.js makes: it makes them for
// the images that are in the library already. Running it twice does no harm.
//
//   node server/src/cli/resize-media.js           the sizes that images lack
//   node server/src/cli/resize-media.js --again   all of them, after a change of quality

import path from 'path';
import { fileURLToPath } from 'url';

import { initDatabase } from '../db/index.js';
import { addMissingCopies } from '../models/media.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

initDatabase(path.resolve(__dirname, '../../../data/cms.db'));
const { changed, failed } = await addMissingCopies({ again: process.argv.includes('--again') });
console.log(`Made copies of ${changed} images.`);
for (const { id, message } of failed) console.error(`${id} failed: ${message}`);
if (failed.length > 0) process.exitCode = 1;
