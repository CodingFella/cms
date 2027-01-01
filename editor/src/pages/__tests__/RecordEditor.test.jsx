// editor/src/pages/__tests__/RecordEditor.test.jsx
// A story's details are saved, checked and previewed along with its text.

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import storySchema from '../../../../content-types/story/schema.json';
import personSchema from '../../../../content-types/person/schema.json';
import programSchema from '../../../../content-types/program/schema.json';
import textSchema from '../../../../content-types/rich-text-section/schema.json';
import { AuthContext } from '@/contexts/AuthContext';
import NewRecord from '@/pages/NewRecord';
import RecordsSection, { RecordEditor } from '@/pages/RecordsSection';

const TYPES = [storySchema, personSchema, programSchema, textSchema].map((schema) => ({
  id: `ct_${schema.name}`,
  name: schema.name,
  entryType: schema.entryType,
  schema,
}));
const STORY = {
  id: 'st_1',
  content_type_id: 'ct_story',
  entry_type: 'page',
  collection: 'story',
  slug: 'hello',
  path: '/news/hello',
  parent_id: 'pg_news',
  status: 'pending',
  updated_at: '2026-08-13T00:00:00.000Z',
  fields: { title: 'Hello', parent: 'pg_news', publishDate: '2026-08-13', body: [] },
};

const PERSON = {
  ...STORY,
  id: 'pe_1',
  content_type_id: 'ct_person',
  collection: 'person',
  slug: 'ann',
  path: '/news/ann',
  fields: { title: 'Ann', parent: 'pg_news', body: [] },
};

const PROGRAM = {
  ...STORY,
  id: 'pr_1',
  content_type_id: 'ct_program',
  collection: 'program',
  fields: { title: 'Art', parent: 'pg_news', offeredAs: 'both' },
};

const api = vi.fn();
vi.mock('@/hooks/useApi', () => ({ useApi: () => api }));

let refuse;
beforeEach(() => {
  refuse = null;
  api.mockReset();
  api.mockImplementation(async (url, { method, body } = {}) => {
    if (method === 'PUT' && refuse) throw refuse;
    if (method === 'PUT') return { data: { ...STORY, ...body } };
    if (method === 'POST') return { data: STORY };
    if (url === '/editor/types') return { data: TYPES };
    if (url === '/editor/entries/person/pe_1') return { data: PERSON };
    if (url === '/editor/entries/program/pr_1') return { data: PROGRAM };
    if (url === '/editor/entries/story/st_1') return { data: STORY };
    if (url === '/editor/entries/layout') return { data: [] };
    if (url.startsWith('/editor/records/story')) {
      return { data: [STORY], total: 120 };
    }
    if (url.startsWith('/editor/options/')) return { data: [] };
    if (url.startsWith('/editor/terms/')) return { data: [], taxonomy: { canAdd: false } };
    if (url.endsWith('/sidebar')) {
      return { data: { type: 'none', layout: null, parent: null, menu: null, parts: [] } };
    }
    throw new Error(`Unexpected request: ${url}`);
  });
});

let router;
async function open(at, role = 'editor') {
  const context = {
    pageMap: { pg_news: { id: 'pg_news', path: '/news', fields: { title: 'News' }, children: [] } },
    refreshPages: vi.fn(),
    typeList: { types: TYPES, newsSite: 'news.example', loading: false },
  };
  router = createMemoryRouter(
    [
      {
        element: <Outlet context={context} />,
        children: [
          { path: '/records/:type', element: <RecordsSection /> },
          { path: '/records/:type/new', element: <NewRecord /> },
          { path: '/records/:type/:id', element: <RecordEditor /> },
        ],
      },
    ],
    { initialEntries: [at] },
  );
  await act(async () => {
    render(
      <AuthContext.Provider value={{ user: { id: 'u', role }, logout: vi.fn() }}>
        <RouterProvider router={router} />
      </AuthContext.Provider>,
    );
  });
}
const puts = () => api.mock.calls.filter(([, options]) => options?.method === 'PUT');

describe('a story', () => {
  it('saves its details with the rest of its fields, and nothing before that', async () => {
    await open('/records/story/st_1');
    fireEvent.change(await screen.findByLabelText('Summary'), { target: { value: 'Short' } });
    expect(screen.getByText('Unsaved changes')).toBeDefined();
    expect(puts()).toEqual([]);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })));
    expect(puts()).toHaveLength(1);
    expect(puts()[0][0]).toBe('/editor/entries/story/st_1');
    expect(puts()[0][1].body.fields).toEqual({ ...STORY.fields, summary: 'Short' });
    expect(screen.queryByText('Unsaved changes')).toBeNull();
  });

  it('shows what is wrong at the field once it is left, and saves it anyway', async () => {
    await open('/records/story/st_1');
    const field = await screen.findByLabelText('Full story on another site');
    const message = storySchema.fields.externalUrl.patternError;
    fireEvent.focusIn(field);
    fireEvent.change(field, { target: { value: 'nope' } });
    expect(screen.queryByText(message)).toBeNull();
    fireEvent.pointerDown(document.body);
    expect(screen.getByText(message)).toBeDefined();
    expect(screen.getByText('1 error')).toBeDefined();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })));
    expect(puts()[0][1].body.fields.externalUrl).toBe('nope');
    expect(screen.queryByText('Unsaved changes')).toBeNull();
  });

  it('keeps the edit when it is refused', async () => {
    await open('/records/story/st_1');
    const field = await screen.findByLabelText('Summary');
    fireEvent.change(field, { target: { value: 'Short' } });
    refuse = Object.assign(new Error('Validation failed'), { fields: { parent: 'Choose a section' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })));
    expect(screen.getByRole('alert').textContent).toContain('not saved');
    expect(field.value).toBe('Short');
    expect(screen.getByText('Unsaved changes')).toBeDefined();
  });
});

describe('a person', () => {
  it('can be in lists only, and then has nothing on the screen that only a page shows', async () => {
    await open('/records/person/pe_1');
    const toggle = await screen.findByRole('switch', { name: 'Has a page of their own' });
    // Someone saved before there was a choice has one.
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(screen.getByLabelText('Pronouns')).toBeDefined();
    expect(screen.getByText('Edit URL')).toBeDefined();

    fireEvent.click(toggle);
    expect(screen.getByText('Only in lists of people')).toBeDefined();
    expect(screen.queryByLabelText('Pronouns')).toBeNull();
    for (const text of ['Edit URL', 'Page settings', 'Preview', 'Add Block']) {
      expect(screen.queryByText(text)).toBeNull();
    }
    expect(screen.getByLabelText('Email')).toBeDefined();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })));
    expect(puts()[0][1].body.fields).toEqual({ ...PERSON.fields, hasPage: false });
  });
});

describe('a program', () => {
  it('has details and no page, so nothing on the screen offers one', async () => {
    await open('/records/program/pr_1');
    const link = await screen.findByLabelText('Link');
    expect(screen.getByText('Only in lists of programs')).toBeDefined();
    for (const text of ['Edit URL', 'Page settings', 'Preview', 'Add Block']) {
      expect(screen.queryByText(text)).toBeNull();
    }
    expect(screen.queryByRole('switch')).toBeNull();
    fireEvent.change(link, { target: { value: '/art' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })));
    expect(puts()[0][1].body.fields).toEqual({ ...PROGRAM.fields, link: '/art' });
  });
});

describe('the list of stories', () => {
  it('says where each one is, and filters by it', async () => {
    const elsewhere = { ...STORY, id: 'st_2', fields: { ...STORY.fields, title: 'Away', externalUrl: 'https://www.news.example/a/' } };
    const before = api.getMockImplementation();
    api.mockImplementation((url, options) =>
      url.startsWith('/editor/records/story') ? Promise.resolve({ data: [STORY, elsewhere], total: 2 }) : before(url, options),
    );
    await open('/records/story');
    const rowOf = (name) => screen.getByRole('link', { name }).closest('tr').textContent;
    await screen.findByRole('link', { name: 'Away' });
    expect(rowOf('Hello')).toContain('This site');
    expect(rowOf('Away')).toContain('news.example');
    await act(async () => fireEvent.change(screen.getByLabelText('Source'), { target: { value: 'news' } }));
    expect(api.mock.calls.at(-1)[0]).toContain('source=news');
  });

  it('leads to each one, and filters by what is in the URL', async () => {
    await open('/records/story');
    const link = await screen.findByRole('link', { name: 'Hello' });
    expect(link.getAttribute('href')).toBe('/records/story/st_1');
    expect(screen.getByText('120 stories')).toBeDefined();
    expect(screen.getByText('Page 1 of 3')).toBeDefined();
    expect(screen.getByRole('cell', { name: 'News' })).toBeDefined(); // its section
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'modified' } });
    await waitFor(() => expect(router.state.location.search).toBe('?status=modified'));
    await waitFor(() => expect(api.mock.calls.at(-1)[0]).toContain('status=modified&offset=0'));
  });
});

describe('a new story', () => {
  it('needs a title and a section', async () => {
    await open('/records/story/new');
    const create = screen.getByRole('button', { name: 'Create story' });
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Big news' } });
    expect(create.disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Section/ }));
    fireEvent.click(screen.getByRole('treeitem', { name: 'News' }));
    expect(screen.getByText('/news/big-news')).toBeDefined();
    await act(async () => fireEvent.click(create));
    const [url, { body }] = api.mock.calls.find(([, options]) => options?.method === 'POST');
    expect([url, body.fields]).toEqual([
      '/editor/entries/story',
      { title: 'Big news', body: [], parent: 'pg_news' },
    ]);
    await waitFor(() => expect(router.state.location.pathname).toBe('/records/story/st_1'));
  });
});

describe('a story on another site', () => {
  const choose = async () => {
    await act(async () => fireEvent.click(screen.getByRole('radio', { name: 'From another site' })));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Our book' } });
  };
  const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  const posts = () => api.mock.calls.filter(([, options]) => options?.method === 'POST');

  it('is described on one screen, for the department that its section is in', async () => {
    const before = api.getMockImplementation();
    api.mockImplementation((url, options) =>
      url === '/editor/terms/departments'
        ? Promise.resolve({ data: [{ id: 't_art', name: 'Art', page_id: 'pg_news' }], taxonomy: { canAdd: false } })
        : before(url, options),
    );
    await open('/records/story/new?parent=pg_news');
    await choose();
    const add = screen.getByRole('button', { name: 'Add story' });
    expect(add.disabled).toBe(true);
    type(/^Link to the story/, ' https://paper.example/book ');
    type('Summary', 'Short');
    await act(async () => fireEvent.click(add));
    expect(posts()).toHaveLength(1);
    expect(posts()[0][1].body.fields).toEqual({
      title: 'Our book',
      externalUrl: 'https://paper.example/book',
      publishDate: expect.stringMatching(/^\d{4}-\d\d-\d\d$/),
      summary: 'Short',
      departments: ['t_art'],
      body: [],
      parent: 'pg_news',
    });
  });

  it.each([
    ['paper.example', storySchema.fields.externalUrl.patternError],
    ['https://news.example/a/', 'For a story on news.example, choose "From news.example" above'],
  ])('is not added with the link %s, and says why', async (link, message) => {
    await open('/records/story/new?parent=pg_news');
    await choose();
    type(/^Link to the story/, link);
    expect(screen.queryByText(message)).toBeNull();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Add story' })));
    expect(screen.getByText(message)).toBeDefined();
    expect(posts()).toEqual([]);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText(/^Link to the story/)));
  });

  it('has a form with only what lists need', async () => {
    const entry = { ...STORY, fields: { ...STORY.fields, externalUrl: 'https://paper.example/' }, is_elsewhere: true };
    const before = api.getMockImplementation();
    api.mockImplementation((url, options) =>
      url === '/editor/entries/story/st_1' && !options?.method ? Promise.resolve({ data: entry }) : before(url, options),
    );
    await open('/records/story/st_1');
    expect((await screen.findByLabelText('Link to the story')).value).toBe('https://paper.example/');
    expect(screen.getByText('Only in lists of stories')).toBeDefined();
    for (const name of ['Photo caption', 'Photo on the page', 'Related stories', 'Edit URL', 'Preview', 'Add Block']) {
      expect(screen.queryByText(name)).toBeNull();
    }
    type('Summary', 'Short');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save' })));
    expect(puts()[0][1].body.fields).toEqual({ ...entry.fields, summary: 'Short' });
  });
});

describe('a story of the news site', () => {
  const found = [
    { url: 'https://news.example/a/', title: 'Robots', date: '2026-09-04', thumbnail: null, entryId: null },
    { url: 'https://news.example/b/', title: 'Bees', date: '2026-09-01', thumbnail: null, entryId: 'st_1' },
  ];

  it('is added with its link and a section, and words search for it', async () => {
    const before = api.getMockImplementation();
    api.mockImplementation((url, options) => {
      if (url === '/editor/news') return Promise.resolve({ data: STORY });
      if (!url.startsWith('/editor/news')) return before(url, options);
      const search = new URLSearchParams(url.split('?')[1]).get('search');
      return Promise.resolve({ data: search.startsWith('http') ? found.filter((s) => s.url === search) : found });
    });
    await open('/records/story/new?parent=pg_news');
    await act(async () => fireEvent.click(screen.getByRole('radio', { name: 'From news.example' })));
    const add = screen.getByRole('button', { name: 'Add story' });
    const link = screen.getByLabelText(/^Link to the story/);
    const type = (value) => act(async () => fireEvent.change(link, { target: { value } }));
    expect(add.disabled).toBe(true);

    await type(found[1].url);
    expect((await screen.findByRole('link', { name: 'Already here' })).getAttribute('href')).toBe('/records/story/st_1');
    expect(add.disabled).toBe(true);
    await type('https://news.example/nope/');
    expect(await screen.findByText('There is no story at this link on news.example')).toBeDefined();

    await type('ro');
    const robots = await screen.findByRole('button', { name: /Robots/ });
    await act(async () => fireEvent.click(robots));
    expect(link.value).toBe(found[0].url);
    expect(screen.getByLabelText('Title').value).toBe('Robots');
    await act(async () => fireEvent.click(add));
    expect(api).toHaveBeenCalledWith('/editor/news', { method: 'POST', body: { url: found[0].url, parent: 'pg_news' } });
  });

  it('has a form with only its section, departments and tags', async () => {
    const fields = { ...STORY.fields, summary: 'From there', externalUrl: found[0].url };
    const before = api.getMockImplementation();
    api.mockImplementation((url, options) =>
      url === '/editor/entries/story/st_1'
        ? Promise.resolve({ data: { ...STORY, fields, from_news: true } })
        : before(url, options),
    );
    await open('/records/story/st_1');
    expect(await screen.findByText('From there')).toBeDefined();
    expect(screen.getByLabelText('Title').readOnly).toBe(true);
    expect(screen.getByText('Section')).toBeDefined();
    expect(screen.getByText('Departments')).toBeDefined();
    expect(screen.getByText('Tags')).toBeDefined();
    expect(screen.getByText('Only in lists of stories')).toBeDefined();
    for (const name of ['Summary', 'Photo', 'Topics', 'Full story on another site', 'Edit URL', 'Preview']) {
      expect(screen.queryByText(name)).toBeNull();
    }
  });

  it.each([
    ['contributor', null, true],
    ['contributor', 'rev_1', false],
    ['editor', 'rev_1', true],
    ['viewer', null, false],
  ])('says to delete a wrong one only to who can (%s, %s)', async (role, approved, can) => {
    const entry = { ...STORY, fields: { ...STORY.fields, externalUrl: found[0].url }, from_news: true, approved_revision_id: approved };
    const before = api.getMockImplementation();
    api.mockImplementation((url, options) =>
      url === '/editor/entries/story/st_1' ? Promise.resolve({ data: entry }) : before(url, options),
    );
    await open('/records/story/st_1', role);
    await screen.findByText(/follow changes there/);
    expect(!!screen.queryByText(/Wrong story\?/)).toBe(can);
  });

  it('is only offered for stories', async () => {
    await open('/records/person/new');
    expect(screen.queryByRole('radio', { name: 'From news.example' })).toBeNull();
  });
});
