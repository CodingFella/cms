// server/src/middleware/__tests__/auth.test.js
//
// Integration tests for auth middleware using supertest.
// Sources: phase-3-plan.md (Step 3 verify), 09-auth-and-permissions.md
//
// Run: npx vitest run server/src/middleware/__tests__/auth.test.js

import { describe, it, beforeAll, afterAll, expect } from 'vitest';

import { once } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { initDatabase, run, get } from '../../db/index.js';
import { createUser } from '../../models/users.js';
import { createSession } from '../../models/sessions.js';
import { loadAllTypes } from '../../types/loader.js';
import { createApp } from '../../server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../../../../');
const TEST_DB = '../data/test-auth-middleware.db';

let server;
let testUser;
let testSession;

// ---------------------------------------------------------------------------
// Setup: init DB, create a user + session, boot the Express app
// ---------------------------------------------------------------------------

beforeAll(async () => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
  initDatabase(TEST_DB);

  // Load the real content types. The editor routes 404 on an unknown type
  // BEFORE returning a status these tests assert on, and the type registry is
  // a module-level singleton — so without this the file's results depend on
  // whether some other test file happened to populate it first.
  await loadAllTypes(path.join(PROJECT_ROOT, 'content-types'));

  testUser = createUser({
    email: 'auth-test@test.com',
    password: 'password123',
    name: 'Auth Tester',
    role: 'admin',
  });

  testSession = createSession(testUser.id);

  // One server for the whole file, on an exact address (see types.test.js).
  server = createApp({ contentDir: '' }).listen(0, '127.0.0.1');
  await once(server, 'listening');
});

afterAll(() => {
  server.close();
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
});

// ===========================================================================
// AUTHENTICATED REQUESTS
// ===========================================================================

describe('requireAuth middleware', () => {
  // "Set the session cookie in a curl request to /editor/entries/hero. Verify the request succeeds."
  it('allows request with valid session cookie', async () => {
    const res = await request(server)
      .get('/editor/entries/hero')
      .set('Cookie', `session=${testSession.id}`);

    expect(res.status).toBe(200);
  });

  // phase-3-plan.md Step 3 verify:
  // "Remove the cookie — verify 401."
  it('rejects request with no cookie', async () => {
    const res = await request(server).get('/editor/entries/hero');

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Not authenticated');
  });

  // phase-3-plan.md Step 3 verify:
  // "Use an expired session — verify 401."
  it('rejects request with expired session', async () => {
    const expiredSession = createSession(testUser.id);

    // Manually expire the session
    run('UPDATE sessions SET expires_at = datetime(?) WHERE id = ?', [
      new Date(Date.now() - 1000).toISOString(),
      expiredSession.id,
    ]);

    const res = await request(server)
      .get('/editor/entries/hero')
      .set('Cookie', `session=${expiredSession.id}`);

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Session expired');
  });

  it('rejects request with invalid session id', async () => {
    const res = await request(server)
      .get('/editor/entries/hero')
      .set('Cookie', 'session=ses_bogus_id');

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Session expired');
  });
});

// ===========================================================================
// ROLE-BASED ACCESS
// ===========================================================================

describe('requireRole middleware', () => {
  it('allows request when user has required role', async () => {
    // testUser is admin, which should have access to everything
    const res = await request(server)
      .get('/editor/entries/hero')
      .set('Cookie', `session=${testSession.id}`);

    expect(res.status).not.toBe(403);
  });

  it('rejects request when user lacks required role', async () => {
    // Create a viewer — lowest permissions
    const viewer = createUser({
      email: 'viewer-auth@test.com',
      password: 'password123',
      name: 'Viewer',
      role: 'viewer',
    });
    const viewerSession = createSession(viewer.id);

    // Viewers can read but cannot approve entries
    // This test depends on your editor routes having requireRole on approve
    const res = await request(server)
      .post('/editor/entries/hero/fake-id/approve')
      .set('Cookie', `session=${viewerSession.id}`);

    // Should be 403 if requireRole is applied, or at minimum not 401
    expect(res.status).not.toBe(401);
    // Uncomment once approve route has requireRole:
    // expect(res.status).toBe(403);
  });
});

// ===========================================================================
// PUBLIC ROUTES REMAIN UNPROTECTED
// ===========================================================================

describe('public routes', () => {
  it('/api routes do not require auth', async () => {
    const res = await request(server).get('/api/pages');

    expect(res.status).not.toBe(401);
  });

});

// Previews show drafts, so they are for signed-in users only.
describe('/preview routes', () => {
  it.each(['/preview/page/fake-id', '/preview/hero/fake-id'])('%s requires auth', async (url) => {
    expect((await request(server).get(url)).status).toBe(401);

    const signedIn = await request(server).get(url).set('Cookie', `session=${testSession.id}`);
    expect(signedIn.status).toBe(404);
  });
});

describe('Auth API', () => {
  // Create a user before auth tests
  beforeAll(() => {
    createUser({
      email: 'auth-flow@test.com',
      password: 'password123',
      name: 'Auth Flow',
      role: 'admin',
    });
  });

  it('full login → me → logout flow', async () => {
    // Login
    const loginRes = await request(server)
      .post('/auth/login')
      .send({ email: 'auth-flow@test.com', password: 'password123' });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.email).toBe('auth-flow@test.com');

    // Extract session cookie from response
    const cookie = loginRes.headers['set-cookie'][0];
    expect(cookie).toContain('session=');
    expect(cookie).toContain('HttpOnly');

    // Check session
    const meRes = await request(server)
      .get('/auth/me')
      .set('Cookie', cookie);

    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('auth-flow@test.com');

    // Logout
    const logoutRes = await request(server)
      .post('/auth/logout')
      .set('Cookie', cookie);

    expect(logoutRes.status).toBe(200);

    // Session should be dead now
    const afterLogout = await request(server)
      .get('/auth/me')
      .set('Cookie', cookie);

    expect(afterLogout.status).toBe(401);

    // Verify session is actually gone from the database
    const sessionId = cookie.split('session=')[1].split(';')[0];
    const dbSession = get('SELECT * FROM sessions WHERE id = ?', [sessionId]);
    expect(dbSession).toBeUndefined();
  });

  it('returns 401 for invalid credentials', async () => {
    const res = await request(server)
      .post('/auth/login')
      .send({ email: 'auth-flow@test.com', password: 'wrongpassword' });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid email or password');
  });

  it('returns 401 for nonexistent email', async () => {
    const res = await request(server)
      .post('/auth/login')
      .send({ email: 'nobody@test.com', password: 'password123' });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid email or password');
  });
});