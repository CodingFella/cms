// server/src/api/__tests__/terms.test.js

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { once } from 'node:events';
import fs from 'node:fs';
import request from 'supertest';
import { initDatabase } from '../../db/index.js';
import { createSession } from '../../models/sessions.js';
import { createUser } from '../../models/users.js';
import { createApp } from '../../server.js';

const TEST_DB = '../data/test-api-terms.db';
const removeDb = () =>
  ['', '-wal', '-shm'].forEach((end) => fs.rmSync(TEST_DB + end, { force: true }));
let server;
const cookies = {};

beforeAll(async () => {
  removeDb();
  initDatabase(TEST_DB);
  // One server, because a new one for each request can end up on a port in use.
  server = createApp({ site: { name: 'Test' } }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  for (const role of ['editor', 'contributor', 'viewer']) {
    const user = createUser({ email: `${role}@test.com`, password: 'password123', name: role, role });
    cookies[role] = `session=${createSession(user.id).id}`;
  }
});
afterAll(() => {
  server.close();
  removeDb();
});

const send = (role, method, path, body) =>
  request(server)[method](`/editor/terms${path}`).set('Cookie', cookies[role]).send(body);

describe('/editor/terms', () => {
  it('needs a login', async () => {
    expect((await request(server).get('/editor/terms')).status).toBe(401);
  });

  it('says what each role may do', async () => {
    const { body } = await send('contributor', 'get', '');
    const byName = Object.fromEntries(body.data.map((t) => [t.name, t]));
    expect(byName.tags).toMatchObject({ canAdd: true, canChange: false });
    expect(byName.topics).toMatchObject({ canAdd: false, canChange: false });
  });

  it('lets contributors add tags, but not topics', async () => {
    expect((await send('contributor', 'post', '/tags', { name: 'Robots' })).status).toBe(201);
    expect((await send('contributor', 'post', '/topics', { name: 'Robots' })).status).toBe(403);
    expect((await send('viewer', 'post', '/tags', { name: 'Nope' })).status).toBe(403);
  });

  it('lets only editors change, merge and delete', async () => {
    const a = (await send('editor', 'post', '/tags', { name: 'A' })).body.data;
    const b = (await send('editor', 'post', '/tags', { name: 'B' })).body.data;
    for (const [method, path, body] of [
      ['put', `/tags/${a.id}`, { name: 'C' }],
      ['post', `/tags/${a.id}/merge`, { into: b.id }],
      ['delete', `/tags/${a.id}`],
    ]) {
      expect((await send('contributor', method, path, body)).status).toBe(403);
    }
    expect((await send('editor', 'put', `/tags/${a.id}`, { name: 'C' })).body.data.name).toBe('C');
    expect((await send('editor', 'post', `/tags/${a.id}/merge`, { into: b.id })).body.data.id).toBe(b.id);
    expect((await send('editor', 'delete', `/tags/${b.id}`)).status).toBe(204);
  });

  it('explains what is wrong', async () => {
    const res = await send('editor', 'post', '/topics', { name: '' });
    expect([res.status, res.body.fields.name]).toEqual([422, 'Give it a name']);
    expect((await send('editor', 'get', '/nothing')).status).toBe(404);
    expect((await send('editor', 'delete', '/topics/term_gone')).status).toBe(404);
  });
});
