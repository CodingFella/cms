// server/src/api/media.js
// The media library. Mounted at /editor/media, behind requireAuth.

import express, { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { MAX_BYTES } from '../media/process.js';
import {
  MAX_ALT_LENGTH,
  createMedia,
  deleteMedia,
  getMedia,
  listMedia,
  mediaUsage,
  updateMediaAlt,
} from '../models/media.js';

const router = Router();

// The same roles as in editor.js: contributors add and describe, editors delete.
const canEdit = requireRole('admin', 'developer', 'editor', 'contributor');
const canDelete = requireRole('admin', 'developer', 'editor');

const notFound = (res) => res.status(404).json({ error: 'This image no longer exists' });

const wholeNumber = (value, fallback, max = Infinity) => {
  const n = Number.parseInt(value, 10);
  return n >= 0 ? Math.min(n, max) : fallback;
};

/** The X-Filename header, percent-encoded because headers hold only ASCII. */
function readFilename(req) {
  let name = '';
  try {
    name = decodeURIComponent(req.get('X-Filename') || '').trim();
  } catch {
    // not valid encoding
  }
  return name.slice(0, 255) || 'Untitled image';
}

// GET /editor/media?search=&limit=&offset= - newest first
// GET /editor/media?ids=a,b - only those that still exist, in that order
router.get('/', (req, res) => {
  const { search, limit, offset, ids } = req.query;
  if (typeof ids === 'string') {
    const data = ids.split(',').slice(0, 100).map(getMedia).filter(Boolean);
    return res.json({ data, total: data.length });
  }
  const { items, total } = listMedia({
    search: typeof search === 'string' ? search : '',
    limit: wholeNumber(limit, 48, 100),
    offset: wholeNumber(offset, 0),
  });
  res.json({ data: items, total });
});

// GET /editor/media/:id - one image, with the pages and layouts that use it
router.get('/:id', (req, res) => {
  const media = getMedia(req.params.id);
  if (!media) return notFound(res);
  res.json({ data: { ...media, usage: mediaUsage(media.id) } });
});

// POST /editor/media - upload one image. The body is the file itself.
router.post(
  '/',
  canEdit,
  express.raw({ type: ['image/*', 'application/octet-stream'], limit: MAX_BYTES }),
  async (req, res) => {
    if (!Buffer.isBuffer(req.body)) {
      return res.status(400).json({ error: 'Send the image file as the request body' });
    }
    const media = await createMedia({ bytes: req.body, filename: readFilename(req) });
    res.status(201).json({ data: media });
  },
);

// PATCH /editor/media/:id - change the alt text
router.patch('/:id', canEdit, (req, res) => {
  const { alt } = req.body || {};
  if (typeof alt !== 'string') {
    return res.status(400).json({ error: 'alt must be text' });
  }
  if (alt.trim().length > MAX_ALT_LENGTH) {
    return res
      .status(422)
      .json({ error: `Alt text must be at most ${MAX_ALT_LENGTH} characters` });
  }
  const media = updateMediaAlt(req.params.id, alt);
  if (!media) return notFound(res);
  res.json({ data: media });
});

// DELETE /editor/media/:id - only while nothing uses it
router.delete('/:id', canDelete, (req, res) => {
  if (!getMedia(req.params.id)) return notFound(res);
  const usage = mediaUsage(req.params.id);
  if (usage.length > 0) {
    const titles = usage.map((entry) => entry.title).join(', ');
    return res.status(409).json({ error: `This image is still used on: ${titles}` });
  }
  deleteMedia(req.params.id);
  res.status(204).end();
});

router.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'This file is too big. The limit is 20 MB' });
  }
  if (err.name === 'MediaError') {
    return res.status(422).json({ error: err.message });
  }
  next(err);
});

export default router;
