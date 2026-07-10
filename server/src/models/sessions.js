// src/models/sessions.js

import { get, run, generateId } from '../db/index.js';

export const SESSION_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours
export const MAX_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/**
 * @typedef {Object} Session
 * @property {string} id
 * @property {string} user_id
 * @property {string} expires_at
 * @property {string} created_at
 */

/**
 * Create a new session for a user with 24h expiry. Returns the session id and the expiration time
 * @param {string} userId
 * @returns {{ id: string, expiresAt: string }}
 */
export function createSession(userId) {
  const id = generateId('ses');
  const nowMs = Date.now();
  const expiresMs = nowMs + SESSION_DURATION_MS;

  run(
    'INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
    [id, userId, new Date(expiresMs).toISOString(), new Date(nowMs).toISOString()],
  );

  return { id, expiresAt: new Date(expiresMs).toISOString() };
}

/**
 * Get a valid session with its user. Returns null if expired or not found.
 * @param {string} sessionId
 * @returns {{ id: string, user_id: string, expires_at: string, user: Object }|null}
 */
export function getSession(sessionId) {
  const row = get(
    `SELECT s.*, u.id AS uid, u.email, u.name, u.role
     FROM sessions s
     JOIN users u ON s.user_id = u.id
     WHERE s.id = ? AND s.expires_at > datetime('now')
       AND u.deactivated_at IS NULL`,
    [sessionId],
  );

  if (!row) return null;

  return {
    id: row.id,
    user_id: row.user_id,
    expires_at: row.expires_at,
    created_at: row.created_at,
    user: { id: row.uid, email: row.email, name: row.name, role: row.role },
  };
}

/**
 * Extend session expiry by 24h, but never past 7 days from creation.
 * @param {string} sessionId
 */
export function extendSession(sessionId) {
  const nowMs = Date.now();

  const session = get(
    'SELECT * FROM sessions WHERE id = ? AND expires_at > ?',
    [sessionId, new Date(nowMs).toISOString()],
  );
  if (!session) return;

  const createdMs = new Date(session.created_at).getTime();
  const hardMaxMs = createdMs + MAX_LIFETIME_MS;
  const slidingMs = nowMs + SESSION_DURATION_MS;
  const newExpiryMs = Math.min(slidingMs, hardMaxMs);

  run('UPDATE sessions SET expires_at = ? WHERE id = ?', [
    new Date(newExpiryMs).toISOString(),
    sessionId,
  ]);
}

/**
 * Destroy a single session.
 * @param {string} sessionId
 */
export function destroySession(sessionId) {
  run('DELETE FROM sessions WHERE id = ?', [sessionId]);
}

/**
 * Destroy all sessions for a user (e.g., on password change or admin revocation).
 * @param {string} userId
 */
export function destroyUserSessions(userId) {
  run('DELETE FROM sessions WHERE user_id = ?', [userId]);
}

/**
 * Delete all expired sessions. Call periodically for cleanup.
 */
export function cleanExpiredSessions() {
  run("DELETE FROM sessions WHERE expires_at < datetime('now')");
}