import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// src/pipeline/context.js
// gives the driver function context about site config

/* for phase 1
{
  meta: {
    id: entry.id,
    slug: entry.slug,
    status: entry.status,
    createdAt: entry.created_at,
    updatedAt: entry.updated_at
  },
  siteConfig: {  parsed site.config.json  },
  locale: 'en',  // hardcoded for Phase 1

  loadEntry(type, slug) {  query DB, run that type's driver, return enriched },
  loadEntries(type, query) {  query DB, run drivers, return array },

  mode: 'live'
}

*/

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');

/**
 * 
 * @param {Entry} entry - object from row of Entries database table
 * @param {object} siteConfig - Already parsed site.config.json object
 */
export function buildContext(entry, siteConfig) {
    return {
        meta: {
            id: entry.id,
            slug: entry.slug,       // null for blocks
            status: entry.status,
            createdAt: entry.created_at,
            updatedAt: entry.updated_at
        },
        siteConfig,
        locale: 'en', // TODO fix hardcoded language
        mode: 'live'
    };
}