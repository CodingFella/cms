// server/src/models/newsCopies.js
// Which stories follow one of the news site, and what they get from there.

import { get, run } from '../db/index.js';

/** What the news site decides, and the link itself. Nobody can change them here. */
export const NEWS_FIELDS = ['title', 'publishDate', 'summary', 'image', 'caption', 'externalUrl'];

/** The story that an entry follows, or undefined. */
export const newsCopyOf = ({ id, collection, fields }) =>
  collection === 'story' && fields.externalUrl
    ? get('SELECT url, photo, modified FROM news_copies WHERE entry_id = ? AND url = ?', [id, fields.externalUrl])
    : undefined;

export const rememberNewsCopy = (id, { url, photo, modified }) =>
  run('INSERT OR REPLACE INTO news_copies (entry_id, url, photo, modified) VALUES (?, ?, ?, ?)', [
    id,
    url,
    photo,
    modified,
  ]);
