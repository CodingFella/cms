// server/src/api/__tests__/types.test.js
//
// Creating and editing content types over HTTP, against a temporary copy of
// content-types/ so the repo's own types are never touched.

import { describe, it, beforeAll, beforeEach, afterAll, expect } from 'vitest';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { initDatabase } from '../../db/index.js';
import { loadAllTypes } from '../../types/loader.js';
import { formatSchema } from '../../types/schemaRules.js';
import { createApp } from '../../server.js';
import { createUser } from '../../models/users.js';
import { createSession } from '../../models/sessions.js';
import { approveEntry, createEntry, updateEntry } from '../../models/entries.js';

const REPO_TYPES = new URL('../../../../content-types/', import.meta.url).pathname;
const siteConfig = { site: { name: 'Test', baseUrl: 'http://localhost', locale: 'en' } };

let root;
let dir;
let server;
const cookies = {};

beforeAll(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-types-'));
  dir = path.join(root, 'content-types');
  fs.cpSync(REPO_TYPES, dir, {
    recursive: true,
    filter: (file) => path.basename(file) !== '.DS_Store', // Finder leaves these
  });
  initDatabase(path.join(root, 'test.db'));
  await loadAllTypes(dir);
  // One server for the whole file, on an exact address. Given an app, supertest
  // opens a new port per request, and those now and then collide with another
  // program's, which then answers instead.
  server = createApp(siteConfig).listen(0, '127.0.0.1');
  await once(server, 'listening');
  for (const role of ['admin', 'developer', 'editor']) {
    const user = createUser({
      email: `${role}@types.test`,
      password: 'password123',
      name: role,
      role,
    });
    cookies[role] = `session=${createSession(user.id).id}`;
  }
});

beforeEach(() => {
  process.env.CMS_EDIT_TYPES = '1';
});

afterAll(() => {
  server.close();
  delete process.env.CMS_EDIT_TYPES;
  fs.rmSync(root, { recursive: true, force: true });
});

const call = (method, url, body, role = 'admin') => {
  const req = request(server)[method](`/editor/types${url}`).set('Cookie', cookies[role]);
  return body ? req.send(body) : req;
};
const read = async (name) => (await call('get', `/${name}`)).body.data;
const onDisk = (name, file = 'schema.json') =>
  fs.readFileSync(path.join(dir, name, file), 'utf-8');
const schemaOf = (name) => JSON.parse(onDisk(name));

const newType = (name, overrides = {}) => ({
  name,
  schema: {
    label: 'Test type',
    description: 'For tests',
    display: { title: ['quote'] },
    fields: {
      quote: { type: 'longText', label: 'Quote', required: true, maxLength: 300 },
      author: { type: 'text', label: 'Author' },
    },
  },
  template: '<p>{{quote}}</p>',
  guide: '# Test type\n',
  usedIn: ['page.body'],
  ...overrides,
});

/** Save `name` with its schema changed by `edit`. */
async function save(name, edit = () => {}, extra = {}) {
  const type = await read(name);
  edit(type.schema);
  return call('put', `/${name}`, {
    version: type.version,
    schema: type.schema,
    template: type.template,
    guide: type.guide,
    usedIn: type.usage.filter((u) => u.used).map((u) => u.place),
    ...extra,
  });
}

describe('creating a type', () => {
  it('writes a loadable type that can be used at once', async () => {
    const res = await call('post', '', newType('testimonial'));
    expect(res.status).toBe(201);
    expect(fs.readdirSync(path.join(dir, 'testimonial')).sort()).toEqual([
      'AGENTS.md',
      'driver.js',
      'schema.json',
      'template.hbs',
    ]);
    expect(schemaOf('testimonial')).toMatchObject({
      name: 'testimonial',
      entryType: 'block',
      label: 'Test type',
    });
    // The block picker reads the parent's allowedTypes
    expect(schemaOf('page').fields.body.allowedTypes).toContain('testimonial');
    expect(schemaOf('layout').fields.composition.allowedTypes).not.toContain('testimonial');

    const list = await call('get', '');
    const page = list.body.data.find((t) => t.name === 'page');
    expect(page.schema.fields.body.allowedTypes).toContain('testimonial');
    expect(createEntry({ contentType: 'testimonial', fields: { quote: 'Hi' } }).id).toBeTruthy();
  });

  it('leaves no temporary folders behind', () => {
    expect(fs.readdirSync(dir).filter((f) => f.startsWith('.'))).toEqual([]);
  });

  it.each(['../evil', 'a/b', 'Hero', '', '.hidden', 'new', 'has space', '9lives', undefined])(
    'refuses the name %j',
    async (name) => {
      const res = await call('post', '', newType(name));
      expect(res.status).toBe(422);
      expect(res.body.fields.name).toBeTruthy();
      expect(fs.existsSync(path.join(root, 'evil'))).toBe(false);
    },
  );

  it('refuses a name that is taken, loaded or not', async () => {
    expect((await call('post', '', newType('hero'))).status).toBe(409);
    fs.mkdirSync(path.join(dir, 'half-done'));
    fs.writeFileSync(path.join(dir, 'half-done', 'notes.txt'), 'mine');
    expect((await call('post', '', newType('half-done'))).status).toBe(409);
    expect(onDisk('half-done', 'notes.txt')).toBe('mine');
  });

  it.each([
    ['no fields', {}, 'fields'],
    ['a bad key', { 'my-key': { type: 'text', label: 'A' } }, 'fields.my-key'],
    ['a helper name', { json: { type: 'text', label: 'A' } }, 'fields.json'],
    ['an object prototype name', { constructor: { type: 'text', label: 'A' } }, 'fields.constructor'],
    ['no label', { a: { type: 'text', label: ' ' } }, 'fields.a'],
    ['a type with no control', { a: { type: 'composition', label: 'A' } }, 'fields.a'],
    ['an unknown text style', { a: { type: 'richText', label: 'A', allowedTags: ['p'], textStyles: ['huge'] } }, 'fields.a'],
    ['a script tag', { a: { type: 'richText', label: 'A', allowedTags: ['p', 'script'] } }, 'fields.a'],
    ['default rich text tags', { a: { type: 'richText', label: 'A' } }, 'fields.a'],
    ['no options', { a: { type: 'enum', label: 'A', values: [] } }, 'fields.a'],
    ['repeated options', { a: { type: 'enum', label: 'A', values: ['x', 'x'] } }, 'fields.a'],
    ['no heading levels', { a: { type: 'heading', label: 'A', levels: [] } }, 'fields.a'],
    ['an unknown reference', { a: { type: 'reference', label: 'A', to: 'nope' } }, 'fields.a'],
    ['swapped limits', { a: { type: 'text', label: 'A', minLength: 5, maxLength: 2 } }, 'fields.a'],
    ['an empty list', { a: { type: 'list', label: 'A', of: { type: 'object', fields: {} } } }, 'fields.a'],
    [
      'a list in a list',
      { a: { type: 'list', label: 'A', of: { type: 'object', fields: { b: { type: 'list', label: 'B' } } } } },
      'fields.a.b',
    ],
  ])('refuses %s', async (_, fields, at) => {
    const body = newType('broken');
    body.schema.fields = fields;
    const res = await call('post', '', body);
    expect(res.status).toBe(422);
    expect(res.body.fields[at]).toBeTruthy();
    expect(fs.existsSync(path.join(dir, 'broken'))).toBe(false);
  });

  it.each(['{{#if a}}', '{{shout quote}}', '{{> missing}}', '{{#if (nope a)}}x{{/if}}'])(
    'refuses the template %s',
    async (template) => {
      const res = await call('post', '', newType('broken', { template }));
      expect(res.status).toBe(422);
      expect(res.body.fields.template).toBeTruthy();
    },
  );
});

describe('editing a type', () => {
  it("accepts every type in the repo unchanged, and doesn't touch its files", async () => {
    for (const { name } of (await call('get', '')).body.data) {
      const before = ['schema.json', 'template.hbs', 'AGENTS.md'].map((f) => onDisk(name, f));
      const res = await save(name);
      expect(res.body.fields, name).toBeUndefined();
      expect(res.status, name).toBe(200);
      expect(['schema.json', 'template.hbs', 'AGENTS.md'].map((f) => onDisk(name, f))).toEqual(before);
    }
  }, 20_000); // it saves every type, so it takes longer with each new one

  it("formats a schema the way the repo's are written", () => {
    for (const name of ['page', 'layout', 'hero', 'accordion', 'cta-band']) {
      const source = fs.readFileSync(path.join(REPO_TYPES, name, 'schema.json'), 'utf-8');
      expect(`${formatSchema(JSON.parse(source))}\n`).toBe(source);
    }
  });

  it('keeps settings it does not manage', async () => {
    await save('layout', (s) => (s.label = 'Shell'));
    const layout = schemaOf('layout');
    expect(layout.label).toBe('Shell');
    expect(layout.slug).toEqual({ source: 'name', editable: true });
    expect(layout.fields.composition.slotPosition).toBe(1);
    expect(layout.display.title).toBe('name');
  });

  it('serves the change without a restart', async () => {
    const res = await save('cta-band', (s) => {
      s.fields.eyebrow = { type: 'text', label: 'Eyebrow' };
    });
    expect(res.status).toBe(200);
    const list = await call('get', '');
    expect(list.body.data.find((t) => t.name === 'cta-band').schema.fields.eyebrow).toBeTruthy();
  });

  it('saves a change that is only the field order', async () => {
    await save('cta-band', (s) => {
      const { headline, ...rest } = s.fields;
      s.fields = { ...rest, headline };
    });
    expect(Object.keys(schemaOf('cta-band').fields).at(-1)).toBe('headline');
  });

  it('refuses to overwrite a newer version', async () => {
    const { version, schema, template, guide } = await read('hero');
    fs.appendFileSync(path.join(dir, 'hero', 'AGENTS.md'), '\nEdited by hand\n');
    const res = await call('put', '/hero', { version, schema, template, guide });
    expect(res.status).toBe(409);
    expect(onDisk('hero', 'AGENTS.md')).toContain('Edited by hand');
  });

  it("refuses to change a saved field's type", async () => {
    const res = await save('hero', (s) => (s.fields.subhead = { type: 'number', label: 'S' }));
    expect(res.body.fields['fields.subhead']).toMatch(/type/);
  });

  it.each([
    ['page', 'title'],
    ['page', 'body'],
    ['layout', 'isDefault'],
    ['layout', 'composition'],
    ['rich-text-section', 'body'],
  ])('refuses to remove %s.%s', async (name, key) => {
    const res = await save(name, (s) => delete s.fields[key]);
    expect(res.status).toBe(422);
    expect(res.body.fields[`fields.${key}`]).toBeTruthy();
  });

  it('ignores edits to what a composition allows', async () => {
    const before = schemaOf('layout').fields.composition.allowedTypes;
    await save('layout', (s) => {
      s.fields.composition.allowedTypes = [];
      s.fields.composition.label = 'Blocks inside';
    });
    expect(schemaOf('layout').fields.composition).toMatchObject({
      label: 'Blocks inside',
      allowedTypes: before,
    });
  });

  it("refuses a new field that would adopt a removed field's values", async () => {
    await call('post', '', newType('reuse'));
    const entry = createEntry({
      contentType: 'reuse',
      fields: { quote: 'Hi', author: '<img src=x onerror=alert(1)>' },
    });
    // Gone from the draft, but still in the first revision
    updateEntry(entry.id, { fields: { quote: 'Hi' } });

    expect((await save('reuse', (s) => delete s.fields.author)).status).toBe(200);
    const res = await save('reuse', (s) => {
      s.fields.author = { type: 'richText', label: 'Author', allowedTags: ['p'] };
    });
    expect(res.status).toBe(422);
    expect(res.body.fields['fields.author']).toMatch(/removed field/);
  });

  it('stops naming blocks by a field that was removed', async () => {
    await call('post', '', newType('retitle'));
    await save('retitle', (s) => delete s.fields.quote);
    expect(schemaOf('retitle').display.title).toEqual(['author']);
  });

  it('turns usage on and off, but keeps the text type on pages', async () => {
    await save('hero', undefined, { usedIn: ['layout.composition'] });
    expect(schemaOf('page').fields.body.allowedTypes).not.toContain('hero');
    expect(schemaOf('layout').fields.composition.allowedTypes).toContain('hero');

    await save('rich-text-section', undefined, { usedIn: [] });
    expect(schemaOf('page').fields.body.allowedTypes).toContain('rich-text-section');
    expect(schemaOf('page').fields.sidebar.allowedTypes).toContain('rich-text-section');
    expect(schemaOf('layout').fields.composition.allowedTypes).not.toContain('rich-text-section');
  });

  it('allows a block in the body and the sidebar of a page in one save', async () => {
    const { usage } = await read('accordion');
    const labels = Object.fromEntries(usage.map((u) => [u.place, u.label]));
    expect(labels).toMatchObject({ 'page.body': 'Page body', 'page.sidebar': 'Page sidebar' });
    expect(labels['layout.composition']).toBe(schemaOf('layout').label);

    await save('accordion', undefined, { usedIn: ['page.sidebar'] });
    expect(schemaOf('page').fields.body.allowedTypes).not.toContain('accordion');
    expect(schemaOf('page').fields.sidebar.allowedTypes).toContain('accordion');
    await save('accordion', undefined, { usedIn: ['page.body', 'page.sidebar'] });
    expect(schemaOf('page').fields.body.allowedTypes).toContain('accordion');
    expect(schemaOf('page').fields.sidebar.allowedTypes).toContain('accordion');
  });

  it('returns 404 for a type that does not exist', async () => {
    expect((await call('get', '/nope')).status).toBe(404);
    expect((await call('get', '/..%2F..%2Fserver')).status).toBe(404);
    expect((await call('put', '/nope', {})).status).toBe(404);
  });
});

describe('impact on saved content', () => {
  it('counts what an edit would affect, and changes nothing', async () => {
    const body = newType('impact');
    body.schema.fields.body = {
      type: 'richText',
      label: 'Body',
      allowedTags: ['p', 'strong', 'a'],
    };
    await call('post', '', body);
    const add = (fields) => createEntry({ contentType: 'impact', fields });
    approveEntry(add({ quote: 'One', author: 'Ann', body: '<p><strong>x</strong></p>' }).id);
    add({ quote: 'Two', body: '<p>plain</p>' });
    add({ quote: 'Three' });

    const { schema } = await read('impact');
    const before = onDisk('impact');
    schema.fields.body.allowedTags = ['p'];
    schema.fields.author.required = true;
    const res = await call('post', '/impact/impact', { schema });
    expect(res.body.data).toEqual(
      expect.arrayContaining([
        { kind: 'invalid', field: 'author', count: 2, message: 'Required field is missing' },
        { kind: 'formatting', field: 'body', count: 1 },
      ]),
    );

    delete schema.fields.author;
    const removed = await call('post', '/impact/impact', { schema });
    expect(removed.body.data).toContainEqual({ kind: 'removed', field: 'author', count: 1 });
    expect(onDisk('impact')).toBe(before);
  });

  it('reports nothing for an unchanged type', async () => {
    const { schema } = await read('impact');
    expect((await call('post', '/impact/impact', { schema })).body.data).toEqual([]);
  });
});

describe('preview', () => {
  const draftOf = ({ schema, template, usage }) => ({
    schema,
    template,
    usedIn: usage.filter((u) => u.used).map((u) => u.place),
  });

  it('renders every block type, also without any content', async () => {
    const { body } = await call('get', '');
    for (const { name } of body.data.filter(({ entryType }) => entryType === 'block')) {
      const res = await call('post', `/${name}/preview`, {
        fields: {},
        draft: draftOf(await read(name)),
      });
      expect(res.status, name).toBe(200);
      expect(res.body.data.html, name).toContain('preview-frame.js');
    }
  });

  it('shows unsaved changes with sanitized content, and stores nothing', async () => {
    const before = onDisk('accordion', 'template.hbs');
    const type = await read('accordion');
    const res = await call('post', '/accordion/preview', {
      fields: { items: [{ heading: { text: 'One', level: 'h2' }, body: '<p>Two</p><script>x</script>' }] },
      draft: { ...draftOf(type), template: '{{> shared/accordion}}<p>New</p>' },
    });
    const { html, blank } = res.body.data;
    expect(html).toContain('<h2>One</h2>');
    expect(html).toContain('<p>Two</p></div>');
    expect(html).toContain('<p>New</p>');
    expect(html).toContain('/assets/components/accordion.js');
    expect(blank).toBe(false);
    expect(onDisk('accordion', 'template.hbs')).toBe(before);
  });

  it('says when there is nothing to see', async () => {
    const draft = draftOf(await read('accordion'));
    const show = async (fields) =>
      (await call('post', '/accordion/preview', { fields, draft })).body.data.blank;
    expect(await show({})).toBe(true);
    expect(await show({ items: [{}] })).toBe(false); // a row with only an arrow
  });

  it("shows a stand-in for a video, whose player can't run there", async () => {
    const fields = { url: 'https://youtu.be/aqz-KE-bpKQ', title: 'Film' };
    const res = await call('post', '/video/preview', { fields, draft: draftOf(await read('video')) });
    expect(res.body.data.html).toContain('https://i.ytimg.com/vi/aqz-KE-bpKQ/');
    expect(res.body.data.html).not.toContain('/embed/');
    const vimeo = await call('post', '/video/preview', {
      fields: { ...fields, url: 'https://vimeo.com/1062951616' },
      draft: draftOf(await read('video')),
    });
    expect(vimeo.body.data.html).not.toContain('player.vimeo.com');
  });

  it('renders a type that is not saved yet', async () => {
    const { schema, template, usedIn } = newType('never-saved');
    const res = await call('post', '/preview', { fields: { quote: 'Hi' }, draft: { schema, template, usedIn } });
    expect(res.body.data.html).toContain('<p>Hi</p>');
    expect((await call('get', '/never-saved')).status).toBe(404);
  });

  it('explains a template that is half typed', async () => {
    const draft = { ...draftOf(await read('accordion')), template: '{{#if items}}' };
    const res = await call('post', '/accordion/preview', { fields: {}, draft });
    expect(res.status).toBe(422);
    expect(res.body.error).toMatch(/^Template: /);
  });

  it('shows only the saved type where types are read-only', async () => {
    process.env.CMS_EDIT_TYPES = '0';
    const draft = { ...draftOf(await read('accordion')), template: '<p>Injected</p>' };
    const fields = { items: [{ heading: { text: 'One', level: 'h2' } }] };
    const res = await call('post', '/accordion/preview', { fields, draft });
    expect(res.body.data.html).toContain('<h2>One</h2>');
    expect(res.body.data.html).not.toContain('Injected');
    expect((await call('post', '/preview', { fields, draft })).status).toBe(403);
  });

  it('is only for those who work on types', async () => {
    expect((await call('post', '/accordion/preview', { fields: {} }, 'editor')).status).toBe(403);
  });
});

describe('who can edit', () => {
  it('lets developers edit, and editors only read', async () => {
    expect((await call('post', '', newType('by-dev'), 'developer')).status).toBe(201);
    expect((await call('post', '', newType('by-editor'), 'editor')).status).toBe(403);
    const res = await call('get', '/hero', null, 'editor');
    expect(res.status).toBe(200);
    expect(res.body.data.editable).toBe(false);
  });

  it('is read-only unless the server allows it', async () => {
    delete process.env.CMS_EDIT_TYPES;
    expect((await read('hero')).editable).toBe(false);
    expect((await call('post', '', newType('deployed'))).status).toBe(403);
    expect((await save('hero')).status).toBe(403);
    expect(fs.existsSync(path.join(dir, 'deployed'))).toBe(false);
  });

  it('needs a session', async () => {
    expect((await request(server).get('/editor/types/hero')).status).toBe(401);
  });
});

describe('optional fields', () => {
  it('can be cleared, whatever their type', async () => {
    const body = newType('cleared');
    Object.assign(body.schema.fields, {
      stars: { type: 'number', label: 'Stars', min: 1 },
      size: { type: 'enum', label: 'Size', values: ['s', 'm'] },
      on: { type: 'date', label: 'On' },
    });
    await call('post', '', body);
    const entry = createEntry({ contentType: 'cleared', fields: { quote: 'Hi', stars: 3 } });
    const fields = { quote: 'Hi', stars: '', size: '', on: '' };
    expect(updateEntry(entry.id, { fields }).fields).toEqual(fields);
  });
});
