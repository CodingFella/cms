// server/src/api/__tests__/api.test.js
//
// Integration tests for the HTTP layer against the spec.
// Sources: 06-api.md (editor routes, preview), phase-1-plan.md (Steps 10-11)
//
// Run: npx vitest run server/src/api/__tests__/api.test.js

import { describe, it, beforeAll, afterAll, expect } from 'vitest';

import fs from 'node:fs';
import { createUser } from '../../models/users.js';
import { createSession } from '../../models/sessions.js';

const TEST_DB = '../data/test-api.db';
const PORT = 0; // Let OS pick a free port
let server;
let baseUrl;
let sessionId;

beforeAll(async () => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);

  // Boot the app the same way index.js does, but with a test DB and random port.
  // Adjust these imports to match your actual file structure.
  const { initDatabase } = await import('../../db/index.js');
  const { loadAllTypes } = await import('../../types/loader.js');
  const { createApp } = await import('../../server.js');

  const siteConfig = JSON.parse(
    fs.readFileSync(
      new URL('../../../../site.config.json', import.meta.url),
      'utf-8',
    ),
  );

  initDatabase(TEST_DB);
  await loadAllTypes(
    new URL('../../../../content-types/', import.meta.url).pathname,
  );

  const app = createApp(siteConfig);

  await new Promise((resolve) => {
    server = app.listen(PORT, () => {
      baseUrl = `http://localhost:${server.address().port}`;
      resolve();
    });
  });

  const user = createUser({
    email: 'test-api@test.com',
    password: 'password123',
    name: 'API Tester',
    role: 'admin',
  });

  const session = createSession(user.id);
  sessionId = session.id;
});

afterAll(() => {
  if (server) server.close();
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
});

// Helper
async function api(method, path, body) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Cookie: `session=${sessionId}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = res.headers.get('content-type')?.includes('json')
    ? await res.json()
    : null;
  return { status: res.status, json, res };
}

// ===========================================================================
// CREATE
// ===========================================================================

describe('POST /editor/entries/:type', () => {
  // 06-api.md: "POST /editor/entries/<type> — create a new entry"
  // "Response: the created entry with id, status: pending, revisionId"
  it('creates a hero block and returns it with id and pending status', async () => {
    const { status, json } = await api('POST', '/editor/entries/hero', {
      fields: { headline: 'API Test Hero', subhead: 'Created via test' },
    });

    expect(status).toBe(201);
    expect(json.data.id).toBeTruthy();
    expect(json.data.status).toBe('pending');
    expect(json.data.entry_type).toBe('block');
  });

  // 08-storage.md: blocks have NULL slug
  it('block entry has null slug in response', async () => {
    const { json } = await api('POST', '/editor/entries/hero', {
      fields: { headline: 'Slug Null Test' },
    });

    expect(json.data.slug).toBe(null);
  });

  // Unknown content type
  it('returns 400 or 404 for unknown content type', async () => {
    const { status } = await api('POST', '/editor/entries/nonexistent', {
      fields: { title: 'Nope' },
    });

    expect(status >= 400).toBeTruthy();
  });
});

// ===========================================================================
// READ
// ===========================================================================

describe('GET /editor/entries/:type/:id', () => {
  // 06-api.md: "GET /editor/entries/<type>/<id> — get an entry by ID (including drafts)"
  it('returns the entry by id', async () => {
    const { json: created } = await api('POST', '/editor/entries/hero', {
      fields: { headline: 'Read Test' },
    });
    const id = created.data.id;

    const { status, json } = await api('GET', `/editor/entries/hero/${id}`);
    expect(status).toBe(200);
    expect(json.data.id).toBe(id);
    expect(json.data.fields.headline).toBe('Read Test');
  });

  it('returns 404 for unknown id', async () => {
    const { status } = await api('GET', '/editor/entries/hero/nonexistent_id');
    expect(status).toBe(404);
  });
});

// ===========================================================================
// LIST
// ===========================================================================

describe('GET /editor/entries/:type', () => {
  // 06-api.md: "GET /editor/entries/<type> — list entries including pending and inactive"
  it('returns an array of entries', async () => {
    const { status, json } = await api('GET', '/editor/entries/hero');
    expect(status).toBe(200);
    expect(Array.isArray(json.data)).toBeTruthy();
    expect(json.data.length > 0).toBeTruthy();
  });
});

// ===========================================================================
// UPDATE
// ===========================================================================

describe('PUT /editor/entries/:type/:id', () => {
  // 06-api.md: "PUT /editor/entries/<type>/<id> — update an entry.
  //   Creates a new revision."
  it('updates fields and creates a new revision', async () => {
    const { json: created } = await api('POST', '/editor/entries/hero', {
      fields: { headline: 'Before Update' },
    });
    const id = created.data.id;

    const { status, json } = await api('PUT', `/editor/entries/hero/${id}`, {
      fields: { headline: 'After Update' },
    });

    expect(status).toBe(200);
    expect(json.data.fields.headline).toBe('After Update');
  });
});

// ===========================================================================
// APPROVE
// ===========================================================================

describe('POST /editor/entries/:type/:id/approve', () => {
  it('publishes a page with its blocks, and never a block by itself', async () => {
    const { json: page } = await api('POST', '/editor/entries/page', {
      fields: { title: 'Approve Test' },
    });
    const { json: block } = await api('POST', '/editor/entries/hero', {
      fields: { headline: { text: 'Approve Test', level: 'h1' } },
      parentId: page.data.id,
    });

    const alone = await api('POST', `/editor/entries/block/${block.data.id}/approve`);
    expect(alone.status).toBe(400);

    const { status, json } = await api('POST', `/editor/entries/page/${page.data.id}/approve`);
    expect(status).toBe(200);
    expect(json.data.status).toBe('approved');
    expect(json.data.approved_at).toBeTruthy();
    expect(json.data.unpublished_changes).toBe(false);

    const { json: after } = await api('GET', `/editor/entries/block/${block.data.id}`);
    expect(after.data.status).toBe('approved');
  });

  it('saves a page with errors, but only publishes it without them', async () => {
    const { json: page } = await api('POST', '/editor/entries/page', { fields: { title: 'With errors' } });
    const id = page.data.id;
    const add = async (fields) =>
      (await api('POST', '/editor/entries/hero', { fields, parentId: id })).json.data.id;
    const [good, bad, removed] = [await add({ headline: 'Fine' }), await add({}), await add({})];
    const put = (body) =>
      api('PUT', `/editor/entries/page/${id}`, { fields: { title: 'With errors', ...body } });
    const row = (blockId) => ({ row: [{ blockId, span: 12 }] });
    const publish = () => api('POST', `/editor/entries/page/${id}/approve`);

    const saved = await api('PUT', `/editor/entries/block/${bad}`, { fields: { headline: '' } });
    expect(saved.status).toBe(200);
    // Not one that isn't on the page any more, because nobody can correct it.
    expect((await put({ body: [row(good), row(bad)] })).json.data.error_counts).toEqual({ body: 1 });
    const refused = await publish();
    expect(refused.status).toBe(422);
    expect(refused.json.error).toBe('Some blocks have errors and the page was not published');
    expect((await api('GET', `/editor/entries/block/${good}`)).json.data.status).toBe('pending');

    // The sidebar is on another screen, and doesn't matter while it is off.
    await put({ body: [row(good)], sidebar: [row(bad)] });
    expect((await publish()).json.error).toBe(
      'Some blocks in the sidebar have errors and the page was not published',
    );
    const off = await put({ body: [row(good)], sidebar: [row(bad)], sidebarType: 'none' });
    expect(off.json.data.error_counts).toEqual({});

    await api('PUT', `/editor/entries/block/${bad}`, { fields: { headline: 'Corrected' } });
    expect((await put({ body: [row(good), row(bad)] })).json.data.error_counts).toEqual({});
    expect((await publish()).json.data.status).toBe('approved');
    expect(removed).toBeTruthy();
  });

  it('refuses data of the wrong kind also in a draft', async () => {
    const { json } = await api('POST', '/editor/entries/hero', { fields: { headline: 'Kind' } });
    const { status, json: body } = await api('PUT', `/editor/entries/hero/${json.data.id}`, {
      fields: { headline: 'Kind', subhead: 5 },
    });
    expect([status, body.fields]).toEqual([422, { subhead: 'Must be a string' }]);
  });

  it('changes a URL by itself, and 409s while the new one is still taken', async () => {
    const add = async (title) =>
      (await api('POST', '/editor/entries/page', { fields: { title } })).json.data;
    const first = await add('Url Owner');
    await api('POST', `/editor/entries/page/${first.id}/approve`);
    const put = (slug) => api('PUT', `/editor/entries/page/${first.id}`, { slug });

    expect((await put('???')).json.fields).toHaveProperty('slug');
    const { status, json } = await put('url-owner-2');
    expect(status).toBe(200);
    expect(json.data).toMatchObject({
      fields: { title: 'Url Owner' },
      path: '/url-owner-2',
      live_path: '/url-owner',
    });

    const second = await add('Url Owner');
    const approval = await api('POST', `/editor/entries/page/${second.id}/approve`);
    expect(approval.status).toBe(409);
    expect(approval.json.error).toContain('still live at /url-owner');
  });

  it('409s when a page in the same place has the URL', async () => {
    const add = (title) => api('POST', '/editor/entries/page', { fields: { title } });
    await add('Same Place');
    const { status, json } = await add('Same Place');
    expect(status).toBe(409);
    expect(json.error).toBe('Another page in the same place already has that URL');
  });

  it('404s for an unknown entry', async () => {
    const { status } = await api('POST', '/editor/entries/page/nope/approve');
    expect(status).toBe(404);
  });
});

// ===========================================================================
// DELETE
// ===========================================================================

describe('DELETE /editor/entries/:type/:id', () => {
  // 06-api.md: "DELETE /editor/entries/<type>/<id> — soft-delete"
  it('soft deletes the entry', async () => {
    const { json: created } = await api('POST', '/editor/entries/hero', {
      fields: { headline: 'Delete Test' },
    });
    const id = created.data.id;

    const { status } = await api('DELETE', `/editor/entries/hero/${id}`);
    expect(status === 200 || status === 204).toBeTruthy();

    // Entry should be gone from listing
    const { json: list } = await api('GET', '/editor/entries/hero');
    const found = list.data.find((e) => e.id === id);
    expect(found).toBe(undefined);
  });
});

// ===========================================================================
// PREVIEW
// ===========================================================================

describe('GET /preview/:type/:id', () => {
  // 06-api.md: "GET /preview/<type>/<id> — dev-only route.
  //   Renders a single block entry as an HTML fragment wrapped in a minimal HTML shell."
  it('returns HTML containing the block content', async () => {
    const { json: created } = await api('POST', '/editor/entries/hero', {
      fields: { headline: 'Preview Hero', subhead: 'Should render' },
    });
    const id = created.data.id;

    const res = await fetch(`${baseUrl}/preview/hero/${id}`, {
      headers: { Cookie: `session=${sessionId}` },
    });
    expect(res.status).toBe(200);

    const html = await res.text();
    expect(html.includes('Preview Hero')).toBeTruthy();
    expect(
      html.includes('<!DOCTYPE html') || html.includes('<!doctype html'),
    ).toBeTruthy();
  });

  // 06-api.md: "Works for any status including pending"
  it('renders pending entries (not just approved)', async () => {
    const { json: created } = await api('POST', '/editor/entries/hero', {
      fields: { headline: 'Pending Preview' },
    });
    const id = created.data.id;
    // Entry is pending (not approved) — preview should still work

    const res = await fetch(`${baseUrl}/preview/hero/${id}`, {
      headers: { Cookie: `session=${sessionId}` },
    });
    expect(res.status).toBe(200);

    const html = await res.text();
    expect(html.includes('Pending Preview')).toBeTruthy();
  });

  // Editor drafts are created unvalidated (validate: false) so empty blocks
  // can be filled in later; validation gates at update/approve.
  it('POST /editor/entries accepts invalid fields as a pending draft', async () => {
    const { status, json } = await api('POST', '/editor/entries/hero', {
      fields: {},
    });

    expect(status).toBe(201);
    expect(json.data.status).toBe('pending');
  });
});

describe('GET /preview/page/:id', () => {
  const link = (url) => `<a href="${url}">x</a>`;
  async function previewWithLinks(urls) {
    const block = (await api('POST', '/editor/entries/rich-text-section', {
      fields: { body: `<p>${urls.map(link).join('')}</p>` },
    })).json.data;
    const page = (await api('POST', '/editor/entries/page', {
      fields: { title: `Links to ${urls[0]}`, body: [{ row: [{ blockId: block.id, span: 12 }] }] },
    })).json.data;
    const res = await fetch(`${baseUrl}/preview/page/${page.id}`, {
      headers: { Cookie: `session=${sessionId}` },
    });
    return res.text();
  }

  it('links to the previews of other pages and opens the rest in a new tab', async () => {
    const linked = (await api('POST', '/editor/entries/page', {
      fields: { title: 'Linked draft', body: [] },
    })).json.data;
    const html = await previewWithLinks([
      `${linked.path}/?a=1#b`, 'https://example.com/', '/no-such-page', '#part', 'mailto:a@b.c',
    ]);
    expect(html).toContain(`<a href="/preview/page/${linked.id}?a=1#b">`);
    expect(html).toContain('<a target="_blank" rel="noopener" href="https://example.com/">');
    expect(html).toContain('<a target="_blank" rel="noopener" href="/no-such-page">');
    expect(html).toContain('<a href="#part">');
    expect(html).toContain('<a href="mailto:a@b.c">');
  });

  it('finds a page that is waiting to move at its old and new URL', async () => {
    const page = (await api('POST', '/editor/entries/page', {
      fields: { title: 'Moving', body: [] },
    })).json.data;
    await api('POST', `/editor/entries/page/${page.id}/approve`);
    await api('PUT', `/editor/entries/page/${page.id}`, { slug: 'moved' });
    const html = await previewWithLinks([page.path, '/moved']);
    expect(html.split(`href="/preview/page/${page.id}"`)).toHaveLength(3);
  });
});

describe('POST /preview/page/:id', () => {
  let page, hero;
  beforeAll(async () => {
    hero = (await api('POST', '/editor/entries/hero', {
      fields: { headline: { text: 'Saved headline', level: 'h1' } },
    })).json.data;
    page = (await api('POST', '/editor/entries/page', {
      fields: { title: 'Preview me', body: [{ row: [{ blockId: hero.id, span: 12 }] }] },
    })).json.data;
  });
  const preview = (body) => api('POST', `/preview/page/${page.id}`, body);

  it('renders the saved draft when nothing is unsaved', async () => {
    const { status, json } = await preview({});
    expect(status).toBe(200);
    expect(json.data.html).toContain('Saved headline');
  });

  it('renders unsaved edits and new blocks without storing them', async () => {
    const { json } = await preview({
      body: [
        { row: [{ blockId: 'new-1', span: 12 }] },
        { row: [{ blockId: hero.id, span: 12 }] },
      ],
      drafts: {
        [hero.id]: { fields: { headline: { text: 'Unsaved headline', level: 'h1' } } },
        'new-1': { type: 'rich-text-section', fields: { body: '<p>Brand new</p>' } },
      },
    });
    expect(json.data.html).toMatch(/Brand new[\s\S]*Unsaved headline/);
    expect(json.data.html).not.toContain('Saved headline');

    const { json: stored } = await api('GET', `/editor/entries/hero/${hero.id}`);
    expect(stored.data.fields.headline.text).toBe('Saved headline');
    expect((await preview({})).json.data.html).not.toContain('Brand new');
  });

  it('sanitizes unsaved rich text like a save does', async () => {
    const { json } = await preview({
      body: [{ row: [{ blockId: 'new-1', span: 12 }] }],
      drafts: {
        'new-1': {
          type: 'rich-text-section',
          fields: { body: '<p onclick="x()">Hi</p><script>alert(1)</script>' },
        },
      },
    });
    expect(json.data.html).toContain('<p>Hi</p>');
    expect(json.data.html).not.toMatch(/alert|onclick/);
  });

  it('rejects malformed data and unknown pages', async () => {
    expect((await preview({ sidebar: 'nope' })).status).toBe(400);
    expect((await preview({ body: 'nope' })).status).toBe(400);
    expect((await preview({ body: [{ row: [null] }] })).status).toBe(400);
    expect((await api('POST', `/preview/page/${hero.id}`, {})).status).toBe(404);
  });
});

// ===========================================================================
// ROLES
// ===========================================================================

describe('GET /editor/links', () => {
  let section;
  let child;
  let story;

  beforeAll(async () => {
    const make = async (type, title, parent) => {
      const { json } = await api('POST', `/editor/entries/${type}`, {
        fields: { title, parent },
      });
      return json.data;
    };
    section = await make('page', 'Linkable Section');
    child = await make('page', 'Linkable Child', section.id);
    story = await make('story', 'Linkable', section.id);
  });

  const labels = async (query) => {
    const { json } = await api('GET', `/editor/links?${query}`);
    return json.data.map(({ label }) => label);
  };

  it('finds pages by title or path, before stories', async () => {
    expect(await labels('search=linkable')).toEqual([
      'Linkable Child',
      'Linkable Section',
      'Linkable',
    ]);
    expect(await labels('search=section/linkable-c')).toEqual(['Linkable Child']);
  });

  it('suggests the pages below the open one, or else beside it', async () => {
    expect(await labels(`from=${section.id}`)).toEqual(['Linkable Child']);
    expect(await labels(`from=${child.id}`)).toEqual([]);
    expect(await labels('')).toContain('Linkable Section');
  });

  it('says where a link leads', async () => {
    const target = async (url) => {
      const { json } = await api('GET', `/editor/links/target?${new URLSearchParams({ url })}`);
      return json.data;
    };
    expect(await target(`${child.path}/?a=1#b`)).toEqual({ id: child.id, label: 'Linkable Child' });
    expect(await target(story.path)).toEqual({ id: story.id, label: 'Linkable' });
    expect(await target('/linkable-section/nowhere')).toBe(null);
    expect(await target('https://example.com/linkable-section')).toBe(null);
  });
});

describe('role enforcement on /editor', () => {
  const roleSessions = {};
  async function sessionFor(role) {
    if (roleSessions[role]) return roleSessions[role];
    const { createUser } = await import('../../models/users.js');
    const { createSession } = await import('../../models/sessions.js');
    const user = createUser({
      email: `test-${role}@test.com`,
      password: 'password123',
      name: `Test ${role}`,
      role,
    });
    roleSessions[role] = createSession(user.id).id;
    return roleSessions[role];
  }

  async function apiAs(role, method, path, body) {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Cookie: `session=${await sessionFor(role)}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return res.status;
  }

  it('viewer can read but not create', async () => {
    expect(await apiAs('viewer', 'GET', '/editor/entries/hero')).toBe(200);
    expect(
      await apiAs('viewer', 'POST', '/editor/entries/hero', {
        fields: { headline: 'nope' },
      }),
    ).toBe(403);
  });

  it('restores a page, for those who can approve', async () => {
    const { json } = await api('POST', '/editor/entries/page', { fields: { title: 'Restore Me' } });
    const { id } = json.data;
    await api('DELETE', `/editor/entries/page/${id}`);
    const restore = `/editor/deleted/${id}/restore`;

    expect(await apiAs('contributor', 'GET', '/editor/deleted')).toBe(403);
    expect(await apiAs('contributor', 'POST', restore)).toBe(403);
    expect((await api('GET', '/editor/deleted')).json.data[0]).toMatchObject({ id, title: 'Restore Me' });

    const other = await api('POST', '/editor/entries/page', { fields: { title: 'Restore Me' } });
    expect((await api('POST', restore)).status).toBe(409);
    await api('DELETE', `/editor/entries/page/${other.json.data.id}`);
    expect((await api('POST', restore)).json.data.path).toBe('/restore-me');
    expect((await api('POST', restore)).status).toBe(404);
  });

  it('contributor can create and delete blocks, but not approve or delete pages', async () => {
    expect(
      await apiAs('contributor', 'POST', '/editor/entries/hero', {
        fields: { headline: 'contributor draft' },
      }),
    ).toBe(201);

    const { json: created } = await api('POST', '/editor/entries/hero', {
      fields: { headline: 'role target' },
    });
    const id = created.data.id;

    expect(
      await apiAs('contributor', 'POST', `/editor/entries/hero/${id}/approve`),
    ).toBe(403);
    // Removing a block is part of draft editing — allowed for contributors
    expect(
      await apiAs('contributor', 'DELETE', `/editor/entries/hero/${id}`),
    ).toBe(204);

    // Pages change site structure — still editor+ only
    const { json: page } = await api('POST', '/editor/entries/page', {
      fields: { title: 'Contributor Delete Target' },
    });
    expect(
      await apiAs('contributor', 'DELETE', `/editor/entries/page/${page.data.id}`),
    ).toBe(403);
    expect(
      await apiAs('viewer', 'DELETE', `/editor/entries/hero/${id}`),
    ).toBe(403);
  });

  it('lets only those who can approve change the order of the page tree', async () => {
    const make = async (type, fields) =>
      (await api('POST', `/editor/entries/${type}`, { fields })).json.data.id;
    const parentId = await make('page', { title: 'Ordered' });
    const child = await make('page', { title: 'Ordered child', parent: parentId });
    const link = await make('link', { label: 'Elsewhere', url: '/x', parent: parentId });
    const order = async () =>
      (await api('GET', '/editor/tree')).json.data
        .filter((entry) => entry.parent_id === parentId)
        .map(({ id }) => id);
    expect(await order()).toEqual([child, link]);

    const swapped = { parentId, ids: [link, child] };
    expect(await apiAs('viewer', 'GET', '/editor/tree')).toBe(200);
    for (const role of ['viewer', 'contributor']) {
      expect(await apiAs(role, 'PUT', '/editor/tree/order', swapped)).toBe(403);
    }
    expect(await order()).toEqual([child, link]);
    expect(await apiAs('editor', 'PUT', '/editor/tree/order', swapped)).toBe(204);
    expect(await order()).toEqual([link, child]);

    expect((await api('PUT', '/editor/tree/order', { parentId, ids: [link] })).status).toBe(409);
    expect((await api('PUT', '/editor/tree/order', { parentId })).status).toBe(400);
    expect(await order()).toEqual([link, child]);
  });

  it('editor can approve', async () => {
    const { json: created } = await api('POST', '/editor/entries/page', {
      fields: { title: 'Editor approves' },
    });
    expect(
      await apiAs(
        'editor',
        'POST',
        `/editor/entries/page/${created.data.id}/approve`,
      ),
    ).toBe(200);
  });
});

// ===========================================================================
// DELETE
// ===========================================================================

describe('DELETE /editor/entries/:type/:id', () => {
  it('deletes the pages below a page only if the user knew how many', async () => {
    const add = async (title, parent) =>
      (await api('POST', '/editor/entries/page', { fields: { title, parent } })).json.data;
    const top = await add('Delete Tree');
    const child = await add('Delete Child', top.id);
    await add('Delete Grandchild', child.id);
    const url = `/editor/entries/page/${top.id}`;

    for (const query of ['', '?pagesBelow=1']) {
      const refused = await api('DELETE', url + query);
      expect(refused.status).toBe(409);
      expect(refused.json.error).toContain('There are 2 pages below this one');
    }
    expect((await api('DELETE', `${url}?pagesBelow=2`)).status).toBe(204);
    expect((await api('GET', `/editor/entries/page/${child.id}`)).status).toBe(404);
  });

  it('refuses to delete a layout still referenced by a page (409)', async () => {
    const { json: layout } = await api('POST', '/editor/entries/layout', {
      fields: { name: 'Delete Test Layout' },
    });
    const layoutId = layout.data.id;

    const { json: page } = await api('POST', '/editor/entries/page', {
      fields: { title: 'Delete Test Page', layout: layoutId },
    });

    const blocked = await api('DELETE', `/editor/entries/layout/${layoutId}`);
    expect(blocked.status).toBe(409);
    expect(blocked.json.error).toContain('still used by');

    // Once the referencing page is gone, the layout can be deleted.
    expect(
      (await api('DELETE', `/editor/entries/page/${page.data.id}`)).status,
    ).toBe(204);
    expect(
      (await api('DELETE', `/editor/entries/layout/${layoutId}`)).status,
    ).toBe(204);
  });
});

// ===========================================================================
// SITE ROOT
// ===========================================================================

describe('GET /', () => {
  it('renders the approved page slugged "home" at the site root', async () => {
    const { json: created } = await api('POST', '/editor/entries/page', {
      fields: { title: 'Home' },
    });
    await api('POST', `/editor/entries/page/${created.data.id}/approve`);

    const res = await fetch(`${baseUrl}/`);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<title>Home</title>');
  });
});

describe('GET /assets/components/:name.js', () => {
  it("serves a type's client script to visitors", async () => {
    const res = await fetch(`${baseUrl}/assets/components/accordion.js`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toMatch(/javascript/);
    expect(await res.text()).toContain('.accordion-toggle');
  });

  it('serves nothing else', async () => {
    for (const name of ['hero', 'nope', '..%2Faccordion%2Fdriver', 'accordion%2F..%2Faccordion%2Fdriver']) {
      const res = await fetch(`${baseUrl}/assets/components/${name}.js`);
      expect(res.status, name).toBe(404);
    }
  });
});
