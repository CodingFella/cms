// src/pipeline/driver.js
// Run a content type's driver with a raw entry and context.

import { getType } from '../types/registry.js';
import { buildContext } from './context.js';

/**
 * @param {string} contentType - Content type name (e.g., "hero")
 * @param {import('../models/entries.js').Entry} rawEntry - Entry from the database
 * @param {object} siteConfig - Parsed site.config.json
 * @returns {object} Enriched data from the driver, or raw fields if the driver fails
 */
export function runDriver(contentType, rawEntry, siteConfig) {
  const type = getType(contentType);
  if (!type) throw new Error(`Unknown content type: ${contentType}`);

  const context = buildContext(rawEntry, siteConfig);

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
