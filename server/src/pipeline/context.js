// src/pipeline/context.js

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getType } from '../types/registry.js';
import { asLive, getDraftByPath, getEntry, getEntryByPath, listEntries } from '../models/entries.js';
import { isScheduled, queryRecords, withoutPrivate } from '../models/records.js';
import { getTerm } from '../models/terms.js';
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
 * @property {(type: string, idOrPath: string) => Object|null} loadEntry
 * @property {(type: string, options?: { limit?: number, offset?: number }) => Object[]} loadEntries
 * @property {(ids?: string[]) => { id: string, name: string, url?: string }[]} loadTerms -
 *   In the order given. `url`: the page about the term, if visitors can see it
 * @property {(options: Object) => { items: Object[], total: number }} queryRecords -
 *   Options as in models/records.js. Items are the fields with `id` and `url`,
 *   not run through a driver: two stories can be related to each other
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

    // Visitors get what is published. A preview shows drafts.
    loadEntry(type, idOrPath) {
      const typeInfo = getType(type);
      if (!typeInfo) return null;
      const isLive = mode === 'live';
      // By ID, or for pages by path. Pages in different places can share a slug.
      let entry = getEntry(idOrPath);
      if (entry && isLive) {
        entry = entry.approved_revision_id ? asLive(entry) : null;
        if (entry && isScheduled(entry)) return null;
      } else if (!entry && typeInfo.entryType === 'page') {
        entry = isLive ? getEntryByPath(idOrPath) : getDraftByPath(idOrPath);
      }
      if (!entry) return null;
      return runDriver(type, entry, buildContext(entry, siteConfig, mode));
    },

    loadEntries(type, { limit = 50, offset = 0 } = {}) {
      const entries = listEntries(type, { published: mode !== 'preview', limit, offset });
      return entries.map((e) =>
        runDriver(type, e, buildContext(e, siteConfig, mode)),
      );
    },

    loadTerms(ids) {
      return (Array.isArray(ids) ? ids : [])
        .map(getTerm)
        .filter(Boolean)
        .map(({ id, name, page_id: pageId }) => {
          const page = pageId && getEntry(pageId);
          const path = page && (mode === 'preview' ? page.path : page.live_path);
          return { id, name, ...(path && { url: path === '/home' ? '/' : path }) };
        });
    },

    queryRecords(options) {
      const { items, total } = queryRecords({ ...options, live: mode !== 'preview' });
      return {
        items: items.map((item) => ({
          ...withoutPrivate(item).fields,
          id: item.id,
          url: item.path,
        })),
        total,
      };
    },
  };
}
