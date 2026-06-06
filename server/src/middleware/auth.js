// src/middleware/auth.js

import { extendSession, getSession } from '../models/sessions.js';
import { SESSION_DURATION_MS } from '../models/sessions.js';

/**
 * Middleware that validates the session cookie on every editor request.
 * Reads the session ID from `req.cookies.session`, looks it up in the DB,
 * attaches the user to `req.user`, and extends the sliding expiry.
 * Returns 401 if no cookie is present or the session is expired/invalid.
 */
export function requireAuth(req, res, next) {
  const sessionId = req.cookies?.session;
  if (!sessionId) return res.status(401).json({ error: 'Not authenticated' });

  const session = getSession(sessionId);
  if (!session) return res.status(401).json({ error: 'Session expired' });

  req.user = session.user;

  // Only extend if more than half the window has elapsed
  const expiresMs = new Date(session.expires_at).getTime();
  const halfWindow = SESSION_DURATION_MS / 2;
  if (expiresMs - Date.now() < halfWindow) {
    extendSession(sessionId);
  }

  next();
}

/**
 * Middleware factory that restricts a route to specific roles.
 * Must be used after `requireAuth` (depends on `req.user`).
 *
 * @param {...string} roles - Allowed roles (e.g., 'admin', 'developer', 'editor')
 * @returns {Function} Express middleware that returns 403 if the user's role is not in the list
 *
 * @example
 * Only admins and developers can reload content types
 * router.post('/types/:name/reload', requireAuth, requireRole('admin', 'developer'), reloadType);
 */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}
