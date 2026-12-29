// src/pipeline/context.js

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getType } from '../types/registry.js';
import { getEntry, listEntries } from '../models/entries.js';
import { get } from '../db/index.js';
import { runDriver } from './driver.js';

/**
 * @typedef {Object} EntryMeta
 * @property {string} id
 * @property {string|null} slug - URL segment; null for blocks/containers
 * @property {string} status - 'pending' | 'approved' | 'inactive'
 * @property {string} entryType - 'page' | 'block' | 'layout' | 'container'
 * @property {string|null} path - Materialized URL path; pages only
 * @property {string} createdAt - ISO timestamp
 * @property {string} updatedAt - ISO timestamp
 */

/**
 * @typedef {Object} Context
 * @property {EntryMeta} meta
 * @property {Object} siteConfig - Parsed site.config.json
 * @property {string} locale - e.g. 'en'
 * @property {string} mode - 'live' | 'preview'
 * @property {Set<string>} [components] - Types rendered so far that have a
 *   component.js; set by renderPage
 * @property {(type: string, idOrSlug: string) => Object|null} loadEntry
 * @property {(type: string, options?: { status?: string, limit?: number, offset?: number }) => Object[]} loadEntries
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');

/**
 * Extra info that a driver needs but doesn't come from Entry
 * @param {Object} entry - Row from entries table
 * @param {Object} siteConfig - Parsed site.config.json
 * @returns {Context}
 */
export function buildContext(entry, siteConfig, mode) {
  return {
    meta: {
      id: entry.id,
      slug: entry.slug,
      status: entry.status,
      entryType: entry.entry_type,
      path: entry.path,
      createdAt: entry.created_at,
      updatedAt: entry.updated_at,
    },
    siteConfig,
    locale: 'en',
    mode,

    // TODO: refine loadEntry and loadEntries as more content types come along
    loadEntry(type, idOrSlug) {
      const typeInfo = getType(type);
      if (!typeInfo) return null;
      // Try by ID first, then by slug (for pages)
      let entry = getEntry(idOrSlug);
      if (!entry && typeInfo.entryType === 'page') {
        entry = get(
          'SELECT * FROM entries WHERE content_type_id = ? AND slug = ? AND deleted_at IS NULL',
          [typeInfo.id, idOrSlug],
        );
        if (entry) entry = getEntry(entry.id);
      }
      if (!entry) return null;
      return runDriver(type, entry, buildContext(entry, siteConfig, mode));
    },

    loadEntries(type, { status = 'approved', limit = 50, offset = 0 } = {}) {
      const entries = listEntries(type, { status, limit, offset });
      return entries.map((e) =>
        runDriver(type, e, buildContext(e, siteConfig, mode)),
      );
    },
  };
}
