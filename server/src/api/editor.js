// src/api/editor.js

import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { getType, getTypeById, hasType } from '../types/registry.js';
import {
  createEntry,
  getEntry,
  listEntries,
  listOptions,
  updateEntry,
  approveEntry,
  deleteEntry,
  isPublishable,
} from '../models/entries.js';
import { listDeleted, restoreEntry } from '../models/deleted.js';
import { findErrors } from '../models/entryErrors.js';
import { findLinkedPage, searchLinks, suggestLinks } from '../models/links.js';
import { keepNewsFields, withNews } from '../models/news.js';
import { queryRecords } from '../models/records.js';
import { listTree, pagesFrom, reorderTree } from '../models/tree.js';
import { describeSidebar } from '../pipeline/sidebar.js';

const router = Router();

// Reads are open to any authenticated user (viewer+); mutations are gated.
// requireAuth is applied to the whole /editor group in server.js.
const APPROVER_ROLES = ['admin', 'developer', 'editor'];
const canEdit = requireRole('admin', 'developer', 'editor', 'contributor');
const canApprove = requireRole(...APPROVER_ROLES);

/**
 * Translate a model-layer error into the appropriate HTTP response.
 * Shared by the create and update routes, which surface the same failures.
 * @param {import('express').Response} res
 * @param {Error} err
 */
function sendModelError(res, err) {
  if (err.name === 'ValidationError') {
    return res
      .status(422)
      .json({ error: 'Validation failed', fields: err.fieldErrors });
  }
  if (err.message.includes('Entry not found')) {
    return res.status(404).json({ error: err.message });
  }
  if (err.message.includes('UNIQUE constraint failed')) {
    const error = err.message.includes('idx_pages_unique_slug')
      ? 'Another page in the same place already has that URL'
      : 'That name is already used by another layout';
    return res.status(409).json({ error });
  }
  if (['LiveUrlError', 'TreeChangedError', 'RestoreError'].includes(err.name)) {
    return res.status(409).json({ error: err.message });
  }
  return res.status(500).json({ error: err.message });
}

// GET /editor/pages/:id/sidebar - what the page's draft shows in its sidebar,
// and which page or layout each part comes from
router.get('/pages/:id/sidebar', (req, res) => {
  const page = getEntry(req.params.id);
  if (!page || page.entry_type !== 'page') {
    return res.status(404).json({ error: `Page not found: ${req.params.id}` });
  }
  res.json({ data: describeSidebar(page) });
});

// GET /editor/tree - every page and link, in menu order
router.get('/tree', (req, res) => {
  res.json({ data: listTree() });
});

// PUT /editor/tree/order - put the pages and links below one page (null: the
// top level) in a new order. Live at once, so only for those who can approve.
router.put('/tree/order', canApprove, (req, res) => {
  const { parentId, ids } = req.body;
  if (!Array.isArray(ids)) return res.status(400).json({ error: 'ids must be a list' });
  try {
    reorderTree(parentId || null, ids);
    res.sendStatus(204);
  } catch (err) {
    return sendModelError(res, err);
  }
});

const wholeNumber = (value, fallback, max) => {
  const n = Number.parseInt(value, 10);
  return n >= 0 ? Math.min(n, max) : fallback;
};
/** A query parameter that may be left out, or given several times. */
const listOf = (value) => (value === undefined ? [] : [value].flat().map(String));

// GET /editor/records/:type - the stories, people or policies, with their drafts, for a
// table: ?search=&term=&below=&status=&source=&sort=&limit=&offset=. Several `term`s: with
// all of them
router.get('/records/:type', (req, res) => {
  if (!getType(req.params.type)?.schema.collection) {
    return res.status(404).json({ error: `Unknown collection: ${req.params.type}` });
  }
  const { search, term, below, status, source, sort, limit, offset } = req.query;
  const { items, total } = queryRecords({
    collection: req.params.type,
    search: listOf(search)[0],
    terms: listOf(term).map((id) => [id]),
    below: listOf(below)[0],
    status: listOf(status)[0],
    source: listOf(source)[0],
    newsSite: req.app.locals.siteConfig?.newsSite,
    sort: listOf(sort)[0],
    limit: wholeNumber(limit, 50, 100),
    offset: wholeNumber(offset, 0, Infinity),
  });
  // Without the whole text of each one.
  const data = items.map(({ fields, overrides, ...entry }) => ({
    ...entry,
    fields: {
      title: fields.title,
      publishDate: fields.publishDate,
      revisedDate: fields.revisedDate,
      jobTitle: fields.jobTitle,
      externalUrl: fields.externalUrl,
    },
  }));
  res.json({ data, total });
});

// GET /editor/options/:type - entries to choose from, by ?search= or ?id=&id=
router.get('/options/:type', (req, res) => {
  if (!hasType(req.params.type)) {
    return res.status(404).json({ error: `Unknown content type: ${req.params.type}` });
  }
  const { search, id } = req.query;
  res.json({
    data: listOptions(req.params.type, {
      search: listOf(search)[0],
      ids: id === undefined ? undefined : listOf(id),
    }),
  });
});

// GET /editor/links - pages, stories and people to link to: ?search=, or without
// it suggestions for a text on the page ?from=
router.get('/links', (req, res) => {
  const search = listOf(req.query.search)[0];
  res.json({ data: search?.trim() ? searchLinks(search) : suggestLinks(listOf(req.query.from)[0]) });
});

// GET /editor/links/target?url= - the page, story or person that a link leads to;
// `data` is null when there is none
router.get('/links/target', (req, res) => {
  const target = findLinkedPage(listOf(req.query.url)[0] || '');
  res.json({
    data: target && { id: target.page.id, label: target.page.fields.title || target.page.slug },
  });
});

// GET /editor/deleted - deleted pages and links, latest first
router.get('/deleted', canApprove, (req, res) => {
  res.json({ data: listDeleted() });
});

// POST /editor/deleted/:id/restore - bring one back, with what was deleted along
// with it. What was live is live again at once, so only for those who can approve.
router.post('/deleted/:id/restore', canApprove, (req, res) => {
  try {
    const entry = restoreEntry(req.params.id);
    if (!entry) return res.status(404).json({ error: 'This is not deleted any more' });
    res.json({ data: entry });
  } catch (err) {
    return sendModelError(res, err);
  }
});

// GET /editor/entries/:contentType — list all entries of a content type
router.get('/entries/:contentType', (req, res) => {
  if (!hasType(req.params.contentType)) {
    return res
      .status(404)
      .json({ error: `Unknown content type: ${req.params.contentType}` });
  }

  const entries = listEntries(req.params.contentType);
  res.json({ data: entries });
});

// GET /editor/entries/:contentType/:id — get one entry by ID
router.get('/entries/:contentType/:id', (req, res) => {
  const entry = getEntry(req.params.id);

  if (!entry) {
    return res.status(404).json({ error: `Entry not found: ${req.params.id}` });
  }

  res.json({ data: entry });
});

// POST /editor/entries/:type — create entry
// slug is optional — ignored for blocks (they get NULL), used for pages in Phase 2
router.post('/entries/:contentType', canEdit, (req, res) => {
  const { fields, slug, parentId } = req.body;

  if (!hasType(req.params.contentType)) {
    return res
      .status(404)
      .json({ error: `Unknown content type: ${req.params.contentType}` });
  }

  if (!fields || typeof fields !== 'object') {
    return res.status(400).json({ error: 'fields must be an object' });
  }

  try {
    const entry = createEntry({
      contentType: req.params.contentType,
      fields,
      slug: slug || undefined,
      validate: false,
      parentId: parentId || null,
    });

    res.status(201).json({ data: entry });
  } catch (err) {
    return sendModelError(res, err);
  }
});

// PUT /editor/entries/:contentType/:id — update entry. contentType is the NAME of the content type
// slug is optional - for pages and layouts, ignored for blocks. On its own it
// changes just the URL and keeps the fields.
// Errors only stand in the way of publishing, except for a link: its form has nothing
// else to save.
router.put('/entries/:contentType/:id', canEdit, async (req, res) => {
  const { fields, slug } = req.body;

  if (!fields && !slug) {
    return res.status(400).json({ error: 'Provide fields, slug, or both' });
  }

  try {
    const entry = getEntry(req.params.id);
    const updated = updateEntry(req.params.id, {
      fields: keepNewsFields(entry, fields) ?? entry?.fields,
      slug,
      validate: entry?.entry_type === 'link',
    });
    res.json({ data: await withNews(req.app.locals.siteConfig?.newsSite, updated) });
  } catch (err) {
    return sendModelError(res, err);
  }
});

/** Why an entry with errors was not published. */
function refusal(entry, fields, { details, ...blocks }) {
  const { schema } = getTypeById(entry.content_type_id);
  const places = Object.keys(blocks);
  if (!places.length) {
    const labels = [...new Set(Object.keys(fields).map((key) => key.split('.')[0]))].map(
      (name) => schema.fields[name]?.label || name,
    );
    return `Check before publishing: ${labels.join(', ')}`;
  }
  // The sidebar has a screen of its own, so say so when there is nothing to see here.
  const where = places.length === 1 && places[0] === 'sidebar' ? ' in the sidebar' : '';
  const kind = entry.collection || entry.entry_type;
  return `Some blocks${where} have errors and the ${kind} was not published`;
}

// POST /editor/entries/:contentType/:id/approve - publish a page or layout,
// along with its blocks
router.post('/entries/:contentType/:id/approve', canApprove, (req, res) => {
  const entry = getEntry(req.params.id);

  if (!entry) {
    return res.status(404).json({ error: `Entry not found: ${req.params.id}` });
  }
  if (!isPublishable(entry)) {
    return res.status(400).json({
      error: 'A block is published with its page or layout. Publish that instead.',
    });
  }

  const { fields, counts } = findErrors(entry);
  if (Object.keys(counts).length > 0) {
    return res.status(422).json({ error: refusal(entry, fields, counts), fields });
  }

  try {
    res.json({ data: approveEntry(entry) });
  } catch (err) {
    return sendModelError(res, err);
  }
});

// DELETE /editor/entries/:contentType/:id — soft delete.
// Deleting a block is part of draft editing (contributor+); deleting a page
// or layout changes site structure and stays editor+.
// A page takes all pages below it along. The request says how many the user was
// told about (?pagesBelow=3), so that none go without a warning.
router.delete('/entries/:contentType/:id', canEdit, (req, res) => {
  try {
    const entry = getEntry(req.params.id);
    if (!entry) {
      return res
        .status(404)
        .json({ error: `Entry not found: ${req.params.id}` });
    }

    // Who added the wrong story of the news site can take it away again, until it is published.
    const isNewsDraft = entry.from_news && !entry.approved_revision_id;
    if (
      entry.entry_type !== 'block' &&
      !isNewsDraft &&
      !APPROVER_ROLES.includes(req.user.role)
    ) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    if (entry.entry_type === 'page') {
      const pagesBelow = pagesFrom(entry.id).length - 1;
      if (pagesBelow !== Number(req.query.pagesBelow || 0)) {
        const count = pagesBelow === 1 ? 'There is 1 page' : `There are ${pagesBelow} pages`;
        return res.status(409).json({
          error: `${count} below this one, which would be deleted too. Reload and try again.`,
        });
      }
    }

    const deleted = deleteEntry(req.params.id);

    if (!deleted) {
      return res
        .status(404)
        .json({ error: `Entry not found: ${req.params.id}` });
    }

    res.sendStatus(204);
  } catch (err) {
    if (err.message.startsWith('Cannot delete layout')) {
      return res.status(409).json({ error: err.message });
    }
    return sendModelError(res, err);
  }
});

export default router;
