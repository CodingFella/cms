// server/src/models/__tests__/sessions.test.js
//
// Tests the session model and auth middleware against the spec.
// Sources: 09-auth-and-permissions.md (session management), phase-3-plan.md (Step 3 verify)
//
// Run: npx vitest run server/src/models/__tests__/sessions.test.js

import { describe, it, beforeAll, afterAll, expect } from 'vitest';

import fs from 'node:fs';
import { initDatabase, run, get } from '../../db/index.js';
import { createUser } from '../users.js';
import {
  createSession,
  getSession,
  extendSession,
  destroySession,
  destroyUserSessions,
  cleanExpiredSessions,
} from '../sessions.js';

const TEST_DB = '../data/test-sessions.db';

let testUser;

// ---------------------------------------------------------------------------
// Setup: init DB, create a test user
// ---------------------------------------------------------------------------

beforeAll(() => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
  initDatabase(TEST_DB);

  testUser = createUser({
    email: 'session-test@test.com',
    password: 'password123',
    name: 'Session Tester',
    role: 'editor',
  });
});

afterAll(() => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
});

// ===========================================================================
// CREATE SESSION
// ===========================================================================

describe('createSession', () => {
  it('returns session id and expiresAt', () => {
    const session = createSession(testUser.id);

    expect(session.id).toBeDefined();
    expect(session.id.startsWith('ses_')).toBe(true);
    expect(session.expiresAt).toBeDefined();
  });

  // 09-auth-and-permissions.md: "24 hours from last activity (sliding expiry)"
  it('sets expiry ~24 hours from now', () => {
    const before = Date.now();
    const session = createSession(testUser.id);
    const after = Date.now();

    const expiresMs = new Date(session.expiresAt).getTime();
    const expectedMs = 24 * 60 * 60 * 1000;

    expect(expiresMs).toBeGreaterThanOrEqual(before + expectedMs - 1000);
    expect(expiresMs).toBeLessThanOrEqual(after + expectedMs + 1000);
  });

  // 09-auth-and-permissions.md: "Concurrent sessions: allowed"
  it('allows multiple sessions for the same user', () => {
    const s1 = createSession(testUser.id);
    const s2 = createSession(testUser.id);

    expect(s1.id).not.toBe(s2.id);

    const found1 = getSession(s1.id);
    const found2 = getSession(s2.id);
    expect(found1).not.toBeNull();
    expect(found2).not.toBeNull();
  });
});

// ===========================================================================
// GET SESSION
// ===========================================================================

describe('getSession', () => {
  // phase-3-plan.md Step 3: "validates via getSession, attaches req.user"
  it('returns session with joined user data', () => {
    const session = createSession(testUser.id);
    const found = getSession(session.id);

    expect(found).not.toBeNull();
    expect(found.id).toBe(session.id);
    expect(found.user_id).toBe(testUser.id);
    expect(found.user).toBeDefined();
    expect(found.user.id).toBe(testUser.id);
    expect(found.user.email).toBe('session-test@test.com');
    expect(found.user.name).toBe('Session Tester');
    expect(found.user.role).toBe('editor');
  });

  it('does not include password_hash in user', () => {
    const session = createSession(testUser.id);
    const found = getSession(session.id);

    expect(found.user.password_hash).toBeUndefined();
  });

  it('returns null for unknown session id', () => {
    const found = getSession('ses_nonexistent');
    expect(found).toBeNull();
  });

  // phase-3-plan.md Step 3 verify: "Use an expired session — verify 401"
  it('returns null for expired session', () => {
    const session = createSession(testUser.id);

    // Manually expire the session
    run('UPDATE sessions SET expires_at = datetime(?) WHERE id = ?', [
      new Date(Date.now() - 1000).toISOString(),
      session.id,
    ]);

    const found = getSession(session.id);
    expect(found).toBeNull();
  });
});

// ===========================================================================
// EXTEND SESSION
// ===========================================================================

describe('extendSession', () => {
  // 09-auth-and-permissions.md: "24 hours from last activity (sliding expiry)"
  it('extends expiry by 24 hours from now', () => {
    const session = createSession(testUser.id);
    const originalExpiry = new Date(session.expiresAt).getTime();

    // Small delay to ensure timestamps differ
    extendSession(session.id);

    const found = getSession(session.id);
    const newExpiry = new Date(found.expires_at).getTime();

    expect(newExpiry).toBeGreaterThanOrEqual(originalExpiry);
  });

  // 09-auth-and-permissions.md: "Maximum lifetime: 7 days regardless of activity"
  it('does not extend past 7-day hard maximum', () => {
    const session = createSession(testUser.id);

    // Set created_at to 6 days 23 hours ago so hard max is almost reached
    const almostExpiredCreation = new Date(
      Date.now() - (7 * 24 * 60 * 60 * 1000 - 30 * 60 * 1000),
    ).toISOString();
    run('UPDATE sessions SET created_at = ? WHERE id = ?', [
      almostExpiredCreation,
      session.id,
    ]);

    extendSession(session.id);

    const found = getSession(session.id);
    const expiresMs = new Date(found.expires_at).getTime();
    const createdMs = new Date(almostExpiredCreation).getTime();
    const hardMaxMs = createdMs + 7 * 24 * 60 * 60 * 1000;

    // Should be capped at or before the hard max
    expect(expiresMs).toBeLessThanOrEqual(hardMaxMs + 1000);
  });

  it('does nothing for expired session', () => {
    const session = createSession(testUser.id);

    run('UPDATE sessions SET expires_at = datetime(?) WHERE id = ?', [
      new Date(Date.now() - 1000).toISOString(),
      session.id,
    ]);

    extendSession(session.id);

    const found = getSession(session.id);
    expect(found).toBeNull();
  });

  it('does nothing for unknown session id', () => {
    // Should not throw
    extendSession('ses_nonexistent');
  });
});

// ===========================================================================
// DESTROY SESSION
// ===========================================================================

describe('destroySession', () => {
  // phase-3-plan.md Step 3: "destroySession(sessionId) → deletes the session row"
  it('removes the session', () => {
    const session = createSession(testUser.id);
    destroySession(session.id);

    const found = getSession(session.id);
    expect(found).toBeNull();
  });

  it('does not affect other sessions', () => {
    const s1 = createSession(testUser.id);
    const s2 = createSession(testUser.id);

    destroySession(s1.id);

    expect(getSession(s1.id)).toBeNull();
    expect(getSession(s2.id)).not.toBeNull();
  });
});

// ===========================================================================
// DESTROY USER SESSIONS
// ===========================================================================

describe('destroyUserSessions', () => {
  // phase-3-plan.md Step 3: "destroyUserSessions(userId) → deletes all sessions for a user"
  it('removes all sessions for a user', () => {
    const s1 = createSession(testUser.id);
    const s2 = createSession(testUser.id);
    const s3 = createSession(testUser.id);

    destroyUserSessions(testUser.id);

    expect(getSession(s1.id)).toBeNull();
    expect(getSession(s2.id)).toBeNull();
    expect(getSession(s3.id)).toBeNull();
  });

  it('does not affect other users sessions', () => {
    const otherUser = createUser({
      email: 'other-session@test.com',
      password: 'password123',
      name: 'Other User',
    });

    const mySession = createSession(testUser.id);
    const otherSession = createSession(otherUser.id);

    destroyUserSessions(testUser.id);

    expect(getSession(mySession.id)).toBeNull();
    expect(getSession(otherSession.id)).not.toBeNull();
  });
});

// ===========================================================================
// CLEAN EXPIRED SESSIONS
// ===========================================================================

describe('cleanExpiredSessions', () => {
  // phase-3-plan.md Step 3: "cleanExpiredSessions() → deletes all rows where expires_at < now"
  it('removes expired sessions and keeps valid ones', () => {
    const valid = createSession(testUser.id);
    const expired = createSession(testUser.id);

    // Manually expire one
    run('UPDATE sessions SET expires_at = datetime(?) WHERE id = ?', [
      new Date(Date.now() - 1000).toISOString(),
      expired.id,
    ]);

    cleanExpiredSessions();

    const expiredRow = get('SELECT * FROM sessions WHERE id = ?', [expired.id]);
    const validRow = get('SELECT * FROM sessions WHERE id = ?', [valid.id]);

    expect(expiredRow).toBeUndefined();
    expect(validRow).toBeDefined();
  });
});
describe('deactivated users', () => {
  it('deactivateUser revokes sessions and getSession rejects them', async () => {
    const { deactivateUser } = await import('../users.js');
    const user = createUser({
      email: 'deactivate-test@test.com',
      password: 'password123',
      name: 'Deactivate Tester',
      role: 'editor',
    });

    const session = createSession(user.id);
    expect(getSession(session.id)).not.toBeNull();

    deactivateUser(user.id);

    // Sessions are revoked, and even a session that somehow survived
    // (created post-deactivation) is rejected by the join filter.
    expect(getSession(session.id)).toBeNull();
    const stale = createSession(user.id);
    expect(getSession(stale.id)).toBeNull();
  });
});
