// editor/src/utils/time.js

/**
 * Format an ISO timestamp as a short "time ago" string relative to `now`.
 * Returns "just now" under a minute, then minutes, hours, days.
 *
 * Pass a ticking `now` (e.g. from a setInterval-backed state) to keep the
 * result live without refetching.
 *
 * @param {string} iso - ISO timestamp (e.g. entry.updated_at)
 * @param {number} [now=Date.now()] - Reference time in ms
 * @returns {string}
 */
export function formatTimeAgo(iso, now = Date.now()) {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';

  const min = Math.floor(Math.max(0, now - then) / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;

  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hr ago`;

  const days = Math.floor(hr / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

const DAY = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });

/** "2026-05-31" as "May 31, 2026" */
export const formatDay = (day) => (day ? DAY.format(new Date(day.slice(0, 10))) : '');
