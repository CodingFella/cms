// server/src/api/terms.js
// Taxonomies and their terms. Mounted at /editor/terms, behind requireAuth.

import { Router } from 'express';
import {
  createTerm,
  deleteTerm,
  getTerm,
  listTerms,
  mergeTerm,
  updateTerm,
} from '../models/terms.js';
import { getTaxonomy, listTaxonomies } from '../taxonomies.js';

const router = Router();

// Terms have no draft, so changing one takes a role that can publish.
const EDITOR_ROLES = ['admin', 'developer', 'editor'];
const canChange = (user) => EDITOR_ROLES.includes(user.role);
const canAdd = (user, { addRole }) =>
  canChange(user) || (addRole === 'contributor' && user.role === 'contributor');

const forUser = (taxonomy, user) => ({
  ...taxonomy,
  canAdd: canAdd(user, taxonomy),
  canChange: canChange(user),
});

const forbid = (res) => res.status(403).json({ error: 'Insufficient permissions' });

/** Answers with what `change` returns, or with why it was refused. */
function answer(res, change, status = 200) {
  try {
    const data = change();
    if (data === undefined) return res.sendStatus(204);
    return res.status(status).json({ data });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(422).json({
        error: Object.values(err.fieldErrors)[0],
        fields: err.fieldErrors,
      });
    }
    if (err.name === 'TermInUseError') return res.status(409).json({ error: err.message });
    console.error('Changing a term failed:', err);
    return res.status(500).json({ error: 'Could not save the term' });
  }
}

router.param('taxonomy', (req, res, next, name) => {
  req.taxonomy = getTaxonomy(name);
  if (!req.taxonomy) return res.status(404).json({ error: `Unknown taxonomy: ${name}` });
  next();
});

router.param('id', (req, res, next, id) => {
  if (getTerm(id)?.taxonomy !== req.taxonomy.name) {
    return res.status(404).json({ error: 'This term no longer exists' });
  }
  if (!canChange(req.user)) return forbid(res);
  next();
});

// GET /editor/terms - the taxonomies, with what the user may do
router.get('/', (req, res) => {
  res.json({ data: listTaxonomies().map((taxonomy) => forUser(taxonomy, req.user)) });
});

// GET /editor/terms/:taxonomy - all its terms, by name
router.get('/:taxonomy', (req, res) => {
  res.json({ data: listTerms(req.taxonomy.name), taxonomy: forUser(req.taxonomy, req.user) });
});

// POST /editor/terms/:taxonomy - add a term: { name, parentId?, description?, pageId? }
router.post('/:taxonomy', (req, res) => {
  if (!canAdd(req.user, req.taxonomy)) return forbid(res);
  answer(res, () => createTerm(req.taxonomy.name, req.body || {}), 201);
});

// PUT /editor/terms/:taxonomy/:id - change some of the same. Live at once.
router.put('/:taxonomy/:id', (req, res) => {
  answer(res, () => updateTerm(req.params.id, req.body || {}));
});

// POST /editor/terms/:taxonomy/:id/merge - { into }: the id of the term that stays
router.post('/:taxonomy/:id/merge', (req, res) => {
  answer(res, () => mergeTerm(req.params.id, req.body?.into));
});

// DELETE /editor/terms/:taxonomy/:id - only a term that nothing uses
router.delete('/:taxonomy/:id', (req, res) => {
  answer(res, () => deleteTerm(req.params.id));
});

export default router;
