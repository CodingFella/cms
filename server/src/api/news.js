// server/src/api/news.js
// Adding stories of the news site (`newsSite` in site.config.json) to lists here.
// Mounted at /editor/news, behind requireAuth.

import { Router } from 'express';
import { requireRole } from '../middleware/auth.js';
import { addNewsStory, storiesHere } from '../models/news.js';
import { findStories, storyAt } from '../wordpress.js';

const router = Router();

// The same roles as in editor.js.
const canEdit = requireRole('admin', 'developer', 'editor', 'contributor');

const siteOf = (req) => req.app.locals.siteConfig?.newsSite;

router.use((req, res, next) => (siteOf(req) ? next() : res.status(404).json({ error: 'This site has no news site' })));

// GET /editor/news?search= - its stories that fit some words, or the one at a link, each with the `entryId` of the one here, if there is one
router.get('/', async (req, res) => {
  const { search } = req.query;
  try {
    const text = typeof search === 'string' ? search.trim() : '';
    const stories = /^https?:\/\//i.test(text)
      ? [await storyAt(siteOf(req), text)].filter(Boolean)
      : await findStories(siteOf(req), { search: text });
    const here = storiesHere(stories.map(({ url }) => url));
    res.json({ data: stories.map((story) => ({ ...story, entryId: here.get(story.url) || null })) });
  } catch (err) {
    console.warn(`No stories from ${siteOf(req)}: ${err.message}`);
    res.status(502).json({ error: 'The news site can’t be reached right now' });
  }
});

// POST /editor/news - add one: { url, parent }
router.post('/', canEdit, async (req, res) => {
  const { url, parent } = req.body || {};
  if (typeof url !== 'string' || typeof parent !== 'string') {
    return res.status(400).json({ error: 'Choose a story and a section' });
  }
  try {
    res.status(201).json({ data: await addNewsStory(siteOf(req), { url, parentId: parent }) });
  } catch (err) {
    if (err.name === 'NewsError') return res.status(409).json({ error: err.message });
    if (err.message.includes('idx_pages_unique_slug')) {
      return res.status(409).json({ error: 'This section has a story with that title already' });
    }
    console.warn(`Could not add ${url}: ${err.message}`);
    res.status(502).json({ error: 'The story could not be fetched from the news site' });
  }
});

export default router;
