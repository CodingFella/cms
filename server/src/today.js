// server/src/today.js
// Which day it is for the site. Dates like publish dates start at midnight there,
// not where the server is.

import fs from 'fs';

const FILE = new URL('../../site.config.json', import.meta.url);
const TIME_ZONE = JSON.parse(fs.readFileSync(FILE, 'utf-8')).site.timezone || 'UTC';

const formatIn = (timeZone) =>
  new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });

const SITE_FORMAT = formatIn(TIME_ZONE); // making one is slow, and lists ask often

/** @returns {string} e.g. "2026-05-31" */
export function today(now = new Date(), timeZone = TIME_ZONE) {
  const format = timeZone === TIME_ZONE ? SITE_FORMAT : formatIn(timeZone);
  const parts = format.formatToParts(now);
  const get = (type) => parts.find((part) => part.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}
