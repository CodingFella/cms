// src/pipeline/driver.js
// Run a content type's driver with a raw entry and context.

import { getType } from '../types/registry.js';
import { buildContext } from './context.js';

/**
 * @param {string} contentType - Content type name (e.g., "hero")
 * @param {import('../models/entries.js').Entry} rawEntry - Entry from the database
 * @param {import('./context.js').Context} [context] - Render context (mode, locale, loaders)
 * @returns {object} Enriched data from the driver, or raw fields if the driver fails
 */
export function runDriver(contentType, rawEntry, context) {
  const type = getType(contentType);
  if (!type) throw new Error(`Unknown content type: ${contentType}`);

  try {
    return type.driver(rawEntry.fields, context);
  } catch (err) {
    console.error(
      `Driver error for ${contentType}/${rawEntry.slug}:`,
      err.message,
    );
    return rawEntry.fields;
  }
}
