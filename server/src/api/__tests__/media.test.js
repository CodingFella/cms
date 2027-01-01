// server/src/api/__tests__/media.test.js
// The media library over HTTP, and image fields on rendered pages.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import sharp from 'sharp';
import { initDatabase, run } from '../../db/index.js';
import { setMediaDir } from '../../media/storage.js';
import { MAX_BYTES } from '../../media/process.js';
import { approveEntry, createEntry, deleteEntry, updateEntry } from '../../models/entries.js';
import { addMissingCopies, getMedia } from '../../models/media.js';
import { createSession } from '../../models/sessions.js';
import { createUser } from '../../models/users.js';
import { registerHelpers } from '../../pipeline/helpers.js';
import { createApp } from '../../server.js';
import { loadAllTypes } from '../../types/loader.js';

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-media-'));
const mediaDir = path.join(temp, 'media');
const cookies = {};
let server;
let photo;

beforeAll(async () => {
  initDatabase(path.join(temp, 'test.db'));
  setMediaDir(mediaDir);
  registerHelpers();
  await loadAllTypes(new URL('../../../../content-types/', import.meta.url).pathname);
  // One server on an exact address, for the reason given in types.test.js.
  server = createApp({ site: { name: 'Test', baseUrl: 'http://localhost:3000' } })
    .listen(0, '127.0.0.1');
  await once(server, 'listening');
  for (const role of ['editor', 'contributor', 'viewer']) {
    const user = createUser({ email: `${role}@test.com`, password: 'password123', name: role, role });
    cookies[role] = `session=${createSession(user.id).id}`;
  }
  photo = await sharp({ create: { width: 1000, height: 500, channels: 3, background: 'teal' } })
    .jpeg()
    .toBuffer();
});

afterAll(() => {
  server.close();
  fs.rmSync(temp, { recursive: true, force: true });
});

const send = (method, url, role = 'editor') =>
  request(server)[method](url).set('Cookie', cookies[role]);

const upload = (filename = 'photo.jpg', { role, bytes = photo, type = 'image/jpeg' } = {}) =>
  send('post', '/editor/media', role)
    .set('Content-Type', type)
    .set('X-Filename', encodeURIComponent(filename))
    .send(bytes);

const add = async (filename) => (await upload(filename)).body.data;

/** An approved page with one image block. */
function pageWith(title, media) {
  const page = createEntry({ contentType: 'page', fields: { title, body: [] } });
  const block = createEntry({
    contentType: 'image',
    fields: { image: media.id, caption: 'A caption' },
    parentId: page.id,
  });
  updateEntry(page.id, { fields: { title, body: [{ row: [{ blockId: block.id, span: 12 }] }] } });
  approveEntry(page.id);
  return page;
}

describe('responses', () => {
  it('are compressed, except for images, which are already', async () => {
    const media = await add('compressed.jpg');
    const page = createEntry({ contentType: 'page', fields: { title: 'Compressed', body: [] } });
    const text = createEntry({
      contentType: 'rich-text-section',
      fields: { body: `<p>${'Long enough to be worth it. '.repeat(50)}</p>` },
      parentId: page.id,
    });
    updateEntry(page.id, { fields: { ...page.fields, body: [{ row: [{ blockId: text.id, span: 12 }] }] } });
    approveEntry(page.id);
    const encoding = async (url) => {
      const { status, headers } = await request(server).get(url).set('Accept-Encoding', 'br, gzip');
      expect(status).toBe(200);
      return headers['content-encoding'];
    };
    expect(await encoding('/compressed')).toBe('br');
    expect(await encoding('/assets/css/components.css')).toBe('br');
    expect(await encoding(media.url)).toBeUndefined();
    expect(await encoding(media.src)).toBeUndefined();
  });
});

describe('assets', () => {
  it('may be kept by browsers only if their address has a version', async () => {
    const cached = async (url) => (await request(server).get(url)).headers['cache-control'];
    expect(await cached('/assets/images/scu-logo.svg')).toContain('max-age=0');
    expect(await cached('/assets/images/scu-logo.svg?v=1')).toContain('immutable');
  });
});

describe('addMissingCopies', () => {
  it('adds only the sizes that an older image lacks', async () => {
    const media = await add('older.jpg');
    const file = (name) => path.join(mediaDir, media.id, name);
    fs.rmSync(file('w768.webp'));
    fs.writeFileSync(file('w480.webp'), 'kept');
    run("UPDATE media SET variant_widths = '[480,960,1000]' WHERE id = ?", [media.id]);

    expect(await addMissingCopies()).toEqual({ changed: 1, failed: [] });
    expect(getMedia(media.id)).toEqual(media);
    expect((await sharp(file('w768.webp')).metadata()).width).toBe(768);
    expect(fs.readFileSync(file('w480.webp'), 'utf-8')).toBe('kept');
    expect(await addMissingCopies()).toEqual({ changed: 0, failed: [] });

    expect(await addMissingCopies({ again: true })).toMatchObject({ failed: [] });
    expect((await sharp(file('w480.webp')).metadata()).width).toBe(480);
    expect(getMedia(media.id)).toEqual(media);
    expect(fs.readdirSync(path.join(mediaDir, media.id)).filter((f) => f.endsWith('.tmp'))).toEqual([]);
  });
});

describe('uploading', () => {
  it('stores the image and serves its files to visitors', async () => {
    const res = await upload('Résumé photo.jpg');
    expect(res.status).toBe(201);
    const media = res.body.data;
    expect(media).toMatchObject({ filename: 'Résumé photo.jpg', alt: '', width: 1000, height: 500 });
    expect(media.src).toBe(`/uploads/${media.id}/w1000.webp`);
    expect(media.srcset).not.toContain('full');
    expect(media.thumbnail).toBe(`/uploads/${media.id}/w480.webp`);

    const file = await request(server).get(media.url);
    expect(file.status).toBe(200);
    expect(file.headers['content-type']).toBe('image/jpeg');
    expect(file.headers['cache-control']).toContain('immutable');
    expect(file.headers['x-content-type-options']).toBe('nosniff');
    expect((await request(server).get(media.thumbnail)).headers['content-type']).toBe('image/webp');
  });

  it('never offers pages a full-size file wider than the largest copy', async () => {
    const wide = await sharp({ create: { width: 2600, height: 100, channels: 3, background: 'teal' } })
      .jpeg()
      .toBuffer();
    const media = (await upload('wide.jpg', { bytes: wide })).body.data;
    expect(media.srcset).toMatch(/w2400\.webp 2400w$/);
    expect(media.srcset).not.toContain('full');
  });

  it('explains what is wrong with a file, and keeps nothing of it', async () => {
    const before = fs.readdirSync(mediaDir);
    const text = await upload('notes.jpg', { bytes: Buffer.from('not an image') });
    expect(text.status).toBe(422);
    expect(text.body.error).toMatch(/JPEG, PNG, WebP or GIF/);

    const big = await upload('big.jpg', { bytes: Buffer.alloc(MAX_BYTES + 1) });
    expect(big.status).toBe(413);
    expect(big.body.error).toMatch(/20 MB/);

    const json = await send('post', '/editor/media').send({ file: 'x' });
    expect(json.status).toBe(400);
    expect(fs.readdirSync(mediaDir)).toEqual(before);
  });
});

describe('roles', () => {
  it('lets viewers look, contributors add and describe, and editors delete', async () => {
    const media = await add('roles.jpg');
    const url = `/editor/media/${media.id}`;

    expect((await request(server).get('/editor/media')).status).toBe(401);
    expect((await send('get', url, 'viewer')).status).toBe(200);
    expect((await upload('x.jpg', { role: 'viewer' })).status).toBe(403);
    expect((await send('patch', url, 'viewer').send({ alt: 'x' })).status).toBe(403);
    expect((await upload('x.jpg', { role: 'contributor' })).status).toBe(201);
    expect((await send('patch', url, 'contributor').send({ alt: 'x' })).status).toBe(200);
    expect((await send('delete', url, 'contributor')).status).toBe(403);
    expect((await send('delete', url)).status).toBe(204);
  });
});

describe('browsing', () => {
  it('lists newest first, in parts, and searches names and alt text', async () => {
    const first = await add('100% bronco_one.jpg');
    const second = await add('bronco-two.jpg');
    await send('patch', `/editor/media/${second.id}`).send({ alt: '  The mission church ' });

    const list = (query) => send('get', '/editor/media').query(query).then((r) => r.body);
    const ids = (body) => body.data.map((m) => m.id);

    const both = await list({ search: 'BRONCO' });
    expect(both.total).toBe(2);
    expect(ids(both)).toEqual([second.id, first.id]);
    expect(ids(await list({ search: 'bronco', limit: 1, offset: 1 }))).toEqual([first.id]);

    const byAlt = await list({ search: 'mission' });
    expect(byAlt.data[0].alt).toBe('The mission church');
    // % and _ are characters here, not wildcards
    expect(ids(await list({ search: '0% b' }))).toEqual([first.id]);
    expect(ids(await list({ search: 'bronco_' }))).toEqual([first.id]);
  });

  it('gives several images by their IDs, in that order and without those that are gone', async () => {
    const add = async (name) =>
      (await request(server).post('/editor/media').set('Cookie', cookies.editor).set('Content-Type', 'image/jpeg').set('X-Filename', name).send(photo)).body.data.id;
    const [a, b] = [await add('a.jpg'), await add('b.jpg')];
    const { body } = await request(server).get(`/editor/media?ids=${b},med_gone,${a}`).set('Cookie', cookies.viewer);
    expect(body.data.map(({ id }) => id)).toEqual([b, a]);
  });

  it('refuses alt text that is too long to be read aloud', async () => {
    const media = await add('long.jpg');
    const res = await send('patch', `/editor/media/${media.id}`).send({ alt: 'a'.repeat(251) });
    expect(res.status).toBe(422);
    expect((await send('patch', '/editor/media/med_none').send({ alt: '' })).status).toBe(404);
  });
});

describe('on a page', () => {
  it('renders every size, the alt text and the caption', async () => {
    const media = await add('render.jpg');
    await send('patch', `/editor/media/${media.id}`).send({ alt: 'A "quoted" <view>' });
    pageWith('Render', media);

    const { text } = await request(server).get('/render');
    expect(text).toContain(`src="/uploads/${media.id}/w1000.webp"`);
    expect(text).toContain(`/uploads/${media.id}/w1000.webp 1000w`);
    expect(text).toMatch(/<img loading="lazy"[^>]* src=/); // in this order, see renderImage
    expect(text).toContain('width="1000" height="500"');
    expect(text).toContain('alt="A &quot;quoted&quot; &lt;view&gt;"');
    expect(text).toMatch(/<figcaption[^>]*>A caption<\/figcaption>/);
  });

  it('gives an undescribed image an empty alt, so screen readers skip it', async () => {
    pageWith('Undescribed', await add('plain.jpg'));
    expect((await request(server).get('/undescribed')).text).toContain('alt=""');
  });

  it('still renders the page when its image is gone', async () => {
    pageWith('Gone', { id: 'med_gone' });
    const res = await request(server).get('/gone');
    expect(res.status).toBe(200);
    expect(res.text).not.toContain('<img');
  });
});

describe('deleting', () => {
  it('refuses while a page uses the image, live or in its draft', async () => {
    const media = await add('used.jpg');
    const url = `/editor/media/${media.id}`;
    const page = pageWith('In use', media);

    const usage = async () => (await send('get', url)).body.data.usage;
    expect(await usage()).toEqual([{ id: page.id, entry_type: 'page', collection: null, title: 'In use' }]);

    const refused = await send('delete', url);
    expect(refused.status).toBe(409);
    expect(refused.body.error).toContain('In use');

    // Off the draft, but visitors still see it until the page is approved.
    updateEntry(page.id, { fields: { title: 'In use', body: [] } });
    expect(await usage()).toHaveLength(1);
    approveEntry(page.id);
    expect(await usage()).toEqual([]);

    expect((await send('delete', url)).status).toBe(204);
    expect((await send('get', url)).status).toBe(404);
    expect(fs.existsSync(path.join(mediaDir, media.id))).toBe(false);
  });
});
