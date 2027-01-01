// server/src/api/types.js
// Content types: list, read, create and edit. Mounted at /editor/types.

import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { listBackgrounds } from '../pipeline/backgrounds.js';
import { renderTypePreview, TypePreviewError } from '../pipeline/typePreview.js';
import { getAllTypes } from '../types/registry.js';
import {
  createType,
  readType,
  typeImpact,
  typesAreEditable,
  updateType,
} from '../types/writer.js';

const router = Router();

const TYPE_EDITOR_ROLES = ['admin', 'developer'];
const canEditTypes = [
  requireRole(...TYPE_EDITOR_ROLES),
  (req, res, next) =>
    typesAreEditable()
      ? next()
      : res.status(403).json({
          error: 'Content types are read-only on this server',
        }),
];

function sendTypeError(res, err) {
  if (err.name === 'ValidationError') {
    return res
      .status(422)
      .json({ error: 'Some settings need fixing', fields: err.fieldErrors });
  }
  if (err.name === 'TypeConflictError') {
    return res.status(409).json({ error: err.message });
  }
  console.error('Content type request failed:', err);
  return res.status(500).json({ error: 'Could not save the content type' });
}

function sendUnknown(req, res) {
  res.status(404).json({ error: `Unknown content type: ${req.params.name}` });
}

const forUser = (type, user) => ({
  ...type,
  editable: typesAreEditable() && TYPE_EDITOR_ROLES.includes(user.role),
});

// GET /editor/types - every content type with its schema, and the colors that
// can go behind the blocks of a page, and the name of the news site to add stories from
router.get('/', (req, res) => {
  const types = getAllTypes().map((t) => ({
    id: t.id,
    name: t.name,
    entryType: t.entryType,
    schema: t.schema,
  }));
  const { newsSite } = req.app.locals.siteConfig || {};
  res.json({
    data: types,
    editable: forUser({}, req.user).editable,
    backgrounds: listBackgrounds(req.app.locals.siteConfig),
    newsSite: newsSite ? new URL(newsSite).hostname : null,
  });
});

// GET /editor/types/:name - one type with its template, AI guide and usage
router.get('/:name', (req, res) => {
  const type = readType(req.params.name);
  if (!type) return sendUnknown(req, res);
  res.json({ data: forUser(type, req.user) });
});

// POST /editor/types - create a block type
router.post('/', canEditTypes, async (req, res) => {
  try {
    const type = await createType(req.body || {});
    res.status(201).json({ data: forUser(type, req.user) });
  } catch (err) {
    sendTypeError(res, err);
  }
});

// PUT /editor/types/:name - save an edited type
router.put('/:name', canEditTypes, async (req, res) => {
  try {
    const type = await updateType(req.params.name, req.body || {});
    if (!type) return sendUnknown(req, res);
    res.json({ data: forUser(type, req.user) });
  } catch (err) {
    sendTypeError(res, err);
  }
});

// POST /editor/types/preview, and /editor/types/:name/preview - a block of a type
// with sample content, as HTML. Stores nothing. Body: { fields: what the block
// holds, draft: { schema, template, usedIn }, the type with its unsaved changes }
async function sendPreview(req, res) {
  const { fields = {}, draft } = req.body || {};
  const { name } = req.params;
  try {
    // A template is close to code, so only those who can save one can try one.
    const type = name ? readType(name) : null;
    if (name && !type) return sendUnknown(req, res);
    const saved = type && {
      ...type,
      usedIn: type.usage.filter(({ used }) => used).map(({ place }) => place),
    };
    const shown = typesAreEditable() ? { ...saved, ...draft } : saved;
    const data = await renderTypePreview({ ...shown, name }, fields, req.app.locals.siteConfig);
    res.json({ data });
  } catch (err) {
    if (err instanceof TypePreviewError) return res.status(422).json({ error: err.message });
    throw err;
  }
}
router.post('/preview', canEditTypes, sendPreview);
router.post('/:name/preview', requireRole(...TYPE_EDITOR_ROLES), sendPreview);

// POST /editor/types/:name/impact - what an edit would do to saved content
router.post('/:name/impact', canEditTypes, (req, res) => {
  try {
    const changes = typeImpact(req.params.name, req.body?.schema);
    if (!changes) return sendUnknown(req, res);
    res.json({ data: changes });
  } catch (err) {
    sendTypeError(res, err);
  }
});

export default router;
