// src/pipeline/context.js

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getType } from '../types/registry.js';
import { asLive, getDraftByPath, getEntry, getEntryByPath, listEntries } from '../models/entries.js';
import { hasOwnPage, isScheduled, queryRecords, withoutPrivate } from '../models/records.js';
import { getMedia } from '../models/media.js';
import { getTerm } from '../models/terms.js';
import { buildDepartmentMenu } from './departmentMenu.js';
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
 * @property {(id: string) => { width: number, height: number }|null} loadImage - An image of the
 *   media library, for a driver that needs its size; templates print it with renderImage
 * @property {(ids?: string[]) => { id: string, name: string, slug: string, url?: string,
 *   location: string, email: string, phone: string }[]} loadTerms - In the order given.
 *   `url`: the page about the term, if visitors can see it, or else its own address
 * @property {(options: Object) => { items: Object[], total: number }} queryRecords -
 *   Options as in models/records.js. Items are the fields with `id` and `url`,
 *   not run through a driver: two stories can be related to each other
 * @property {() => Object} [loadDepartment] - The name, menu, links and footer of the
 *   department that the page is in; see buildDepartment. Set by renderPage
 * @property {() => Object[]} loadDepartmentMenu - All departments and programs by school; see
 *   buildDepartmentMenu
 * @property {{ links: { label?: string, url: string }[], url: string|null, path: string, isHeadline: boolean }} [section] -
 *   For a section banner (pipeline/sectionBanner.js): its links, the address of the page
 *   that its title is about, unless that is this one; `path`, the same also on that page;
 *   and whether that title is the headline
 * @property {string} [pagePath] - The URL of the page that is rendered; set by renderPage
 * @property {{ list?: string, page?: number }} [request] - Which page of which
 *   list was asked for; set by renderPage
 * @property {(entry: Object, options: Object) => Object} queryList -
 *   What a list block shows, as shared/record-list takes it. Options: collection,
 *   fields (the names of its `terms` fields), chosen (ids), count, sort, and name,
 *   what the list is called without a heading. Returns, among others:
 *   `items`; `pages`: { current, last, previous?, next? }, the last two as links,
 *   or null for a list with one page; `level`: that of the items' headings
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

    loadImage: getMedia,

    loadTerms(ids) {
      return (Array.isArray(ids) ? ids : [])
        .map(getTerm)
        .filter(Boolean)
        .map(({ id, name, slug, page_id: pageId, url: address, location, email, phone }) => {
          const page = pageId && getEntry(pageId);
          const path = page && (mode === 'preview' ? page.path : page.live_path);
          const url = path ? (path === '/home' ? '/' : path) : address;
          return { id, name, slug, location, email, phone, ...(url && { url }) };
        });
    },

    queryRecords(options) {
      const { items, total } = queryRecords({ ...options, live: mode !== 'preview' });
      return {
        items: items.map((item) => ({
          ...withoutPrivate(item).fields,
          id: item.id,
          url: hasOwnPage(item) ? item.path : null,
        })),
        total,
      };
    },

    loadDepartmentMenu() {
      return buildDepartmentMenu(this);
    },

    queryList(entry, { collection, fields, chosen, count: limit, sort, name }) {
      const ids = chosen.filter(Boolean);
      const options = ids.length
        ? { ids }
        : {
            // Of each kind of term, a record needs one, or all of them.
            terms: fields
              .map((name) => entry[name] || [])
              .filter((terms) => terms.length)
              .flatMap((terms) => (entry.match === 'all' ? terms.map((id) => [id]) : [terms])),
            below: entry.section || undefined,
            classYear: entry.classYear || undefined,
            sort,
          };
      const load = (page) =>
        this.queryRecords({ collection, limit, offset: (page - 1) * limit, ...options });

      const { id } = this.meta;
      let current = entry.paging && this.request?.list === id ? this.request.page : 1;
      let { items, total } = load(current);
      const last = Math.max(1, Math.ceil(total / limit));
      if (current > last) {
        current = last;
        ({ items } = load(current));
      }
      const linkTo = (page) => `?list=${encodeURIComponent(id)}&page=${page}#list-${id}`;
      const heading = entry.heading?.text ? entry.heading : null;
      return {
        id,
        heading,
        name: heading?.text || name,
        // One level below the block's own heading
        level: heading ? (heading.level === 'h3' ? 'h4' : 'h3') : 'h2',
        isLinks: entry.style === 'links',
        isList: entry.style === 'list',
        isEmptyPreview: !items.length && mode === 'preview',
        items,
        pages:
          entry.paging && last > 1
            ? {
                current,
                last,
                previous: current > 1 && linkTo(current - 1),
                next: current < last && linkTo(current + 1),
              }
            : null,
      };
    },
  };
}
