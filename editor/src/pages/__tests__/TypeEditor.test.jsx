// editor/src/pages/__tests__/TypeEditor.test.jsx
//
// Creating and editing content types against a fake api, through the real
// hooks and routes.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { AuthContext } from '@/contexts/AuthContext';
import TypesSection from '@/pages/TypesSection';
import { usePreviewPanel } from '@/hooks/usePreviewPanel';
import { useTypeList } from '@/hooks/useTypeList';

const CONTENT_TYPES = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../content-types',
);
const file = (name, f) => readFileSync(path.join(CONTENT_TYPES, name, f), 'utf8');
const listed = (name) => {
  const schema = JSON.parse(file(name, 'schema.json'));
  return { id: `ct_${name}`, name, entryType: schema.entryType, schema };
};
const TYPES = ['page', 'layout', 'hero', 'accordion'].map(listed);

let editable;
let impact;
let saveResult;
let preview;
const detail = (name) => ({
  ...listed(name),
  template: file(name, 'template.hbs'),
  guide: file(name, 'AGENTS.md'),
  usage:
    name === 'page'
      ? []
      : [
          { place: 'page.body', label: 'Page body', used: true, locked: false },
          { place: 'layout.composition', label: 'Layout', used: false, locked: false },
        ],
  lockedFields: name === 'page' ? ['title', 'parent', 'layout', 'body'] : [],
  version: 'v1',
  editable,
});

const api = vi.fn(async (url, options) => {
  if (url.startsWith('/editor/entries/')) return { data: [] };
  if (url === '/editor/types' && !options) return { data: TYPES, editable };
  if (url.endsWith('/impact')) return { data: impact };
  if (url.endsWith('/preview')) return { data: preview };
  if (options) {
    if (saveResult) throw saveResult;
    const { name, schema, template, guide, usedIn } = options.body;
    return {
      data: {
        ...detail('hero'),
        name,
        schema,
        template,
        guide,
        usage: [{ place: 'page.body', label: 'Page body', used: usedIn.includes('page.body') }],
      },
    };
  }
  return { data: detail(url.split('/').at(-1)) };
});
vi.mock('@/hooks/useApi', () => ({ useApi: () => api }));

function Shell({ canSeeTypes = true }) {
  return <Outlet context={{ typeList: useTypeList(), canSeeTypes, preview: usePreviewPanel() }} />;
}

function open(url, props) {
  const router = createMemoryRouter(
    [
      {
        element: <Shell {...props} />,
        children: [
          { path: '/types', element: <TypesSection /> },
          { path: '/types/new', element: <TypesSection create /> },
          { path: '/types/:name', element: <TypesSection /> },
          { path: '/pages', element: <p>Pages</p> },
        ],
      },
    ],
    { initialEntries: [url] },
  );
  render(
    <AuthContext.Provider value={{ user: { role: 'admin' } }}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  );
  return router;
}

const saves = () =>
  api.mock.calls.filter(([url, o]) => o?.method && !/\/(impact|preview)$/.test(url)).map(([url, o]) => [o.method, url, o.body]);
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
const tab = (name) => fireEvent.click(screen.getByRole('tab', { name }));

let errorSpy;
beforeEach(() => {
  editable = true;
  impact = [];
  saveResult = null;
  preview = { html: '<!DOCTYPE html><p>Rendered</p>', blank: false };
  api.mockClear();
  errorSpy = vi.spyOn(console, 'error').mockImplementation((...args) => {
    throw new Error(`console.error during render: ${args.map((a) => a?.stack || a).join(' ')}`);
  });
});
afterEach(() => errorSpy.mockRestore());

describe('creating a type', () => {
  it('goes from a name and a field to a saved type', async () => {
    const router = open('/types/new');
    fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'Pull Quote' } });
    click('Add field');
    click(/^Long text/);
    type('Label', 'Quote text');
    fireEvent.click(screen.getByRole('switch', { name: 'Required' }));

    // The form editors will get builds up beside it
    const preview = screen.getByRole('region', { name: 'Form preview' });
    expect(within(preview).getByLabelText(/Quote text/).tagName).toBe('TEXTAREA');

    tab('Template');
    expect(screen.getByLabelText('template.hbs').value).toContain('<p>{{quoteText}}</p>');

    click('Create');
    await waitFor(() => expect(router.state.location.pathname).toBe('/types/pull-quote'));
    expect(saves()).toEqual([
      [
        'POST',
        '/editor/types',
        expect.objectContaining({
          name: 'pull-quote',
          usedIn: ['page.body'],
          schema: {
            label: 'Pull Quote',
            description: '',
            display: { title: ['quoteText'] },
            fields: { quoteText: { type: 'longText', label: 'Quote text', required: true } },
          },
        }),
      ],
    ]);
  });

  it('keeps a hand-edited template when fields change', async () => {
    open('/types/new');
    await screen.findByLabelText('Title');
    tab('Template');
    type('template.hbs', '<b>mine</b>');
    tab('Fields');
    click('Add field');
    click(/^Text/);
    type('Label', 'Name');
    tab('Template');
    expect(screen.getByLabelText('template.hbs').value).toBe('<b>mine</b>');
    expect(screen.getByText('Not in the template')).toBeTruthy();
    click(/^Name/);
    expect(screen.getByLabelText('template.hbs').value).toContain('{{name}}');
  });

  it('stops at a field with no label', async () => {
    open('/types/new');
    fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'X' } });
    click('Add field');
    click(/^Text/);
    click('Create');
    expect(await screen.findByText('Give the field a label')).toBeTruthy();
    expect(screen.getByText('Some settings need fixing')).toBeTruthy();
    expect(saves()).toEqual([]);

    type('Label', 'Name'); // fixing it clears the message
    expect(screen.queryByText('Give the field a label')).toBe(null);
    expect(screen.queryByText('Some settings need fixing')).toBe(null);
  });

  it('warns when the block could not be used anywhere', async () => {
    open('/types/new');
    await screen.findByLabelText('Title');
    tab('Settings');
    fireEvent.click(screen.getByRole('switch', { name: 'Page body' }));
    tab('Fields');
    expect(screen.getByText('Not used anywhere.')).toBeTruthy();
  });

  it('builds the fields of a list', async () => {
    open('/types/new');
    fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'Team' } });
    click('Add field');
    click(/^List/);
    type('Label', 'People');
    fireEvent.click(screen.getAllByRole('button', { name: 'Add field' })[0]);
    expect(screen.queryByRole('button', { name: /^List/ })).toBe(null);
    click(/^Text/);
    fireEvent.change(screen.getAllByLabelText('Label')[1], { target: { value: 'Full name' } });
    click('Create');
    await waitFor(() => expect(saves()).toHaveLength(1));
    expect(saves()[0][2].schema.fields).toEqual({
      people: {
        type: 'list',
        label: 'People',
        of: { type: 'object', fields: { fullName: { type: 'text', label: 'Full name' } } },
      },
    });
  });
});

describe('editing a type', () => {
  it('has nothing to save until something changes', async () => {
    open('/types/hero');
    expect((await screen.findByRole('button', { name: 'Save' })).disabled).toBe(true);
    type('Title', 'Big Hero');
    expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(false);
    type('Title', 'Hero Banner');
    expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(true);
  });

  it('saves with Cmd+S, sending the version it opened', async () => {
    open('/types/hero');
    await screen.findByRole('button', { name: 'Save' });
    type('Title', 'Big Hero');
    fireEvent.keyDown(window, { key: 's', metaKey: true });
    await waitFor(() => expect(saves()).toHaveLength(1));
    expect(saves()[0]).toEqual(['PUT', '/editor/types/hero', expect.objectContaining({ version: 'v1' })]);
  });

  it('asks before a change that affects saved content', async () => {
    impact = [
      { kind: 'removed', field: 'buttonUrl', count: 5 },
      { kind: 'invalid', field: 'subhead', count: 1, message: 'Required field is missing' },
    ];
    open('/types/hero');
    fireEvent.click(await screen.findByRole('button', { name: 'Options for Button URL' }));
    // The form has a sample photo, which can be removed too.
    fireEvent.click(screen.getAllByRole('button', { name: 'Remove' })[0]);
    click('Save');

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Button URL was removed.')).toBeTruthy();
    expect(within(dialog).getByText('Subhead is now required.')).toBeTruthy();
    expect(within(dialog).getByText(/5 entries have a value.*template still uses it/)).toBeTruthy();
    click('Cancel');
    expect(saves()).toEqual([]);

    click('Save');
    fireEvent.click(await screen.findByRole('button', { name: 'Save anyway' }));
    await waitFor(() => expect(saves()).toHaveLength(1));
    expect(Object.keys(saves()[0][2].schema.fields)).not.toContain('buttonUrl');
  });

  it('shows a server problem on the tab it belongs to', async () => {
    saveResult = Object.assign(new Error('Some settings need fixing'), {
      fields: { template: 'Line 2: there is no helper named "shout"' },
    });
    open('/types/hero');
    await screen.findByRole('button', { name: 'Save' });
    type('Title', 'Big Hero');
    click('Save');
    expect(await screen.findByText(/no helper named/)).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Template' }).getAttribute('aria-selected')).toBe('true');
  });

  it("keeps built-in fields and saved keys fixed", async () => {
    open('/types/page');
    fireEvent.click(await screen.findByRole('button', { name: /^Title/ }));
    await act(async () => {}); // the preview's reference fields load their options
    expect(screen.getByLabelText('Key').disabled).toBe(true);
    expect(screen.getByRole('switch', { name: 'Required' }).disabled).toBe(true);
    click('Options for Title');
    expect(screen.getByRole('button', { name: 'Move down' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remove' })).toBe(null);
  });

  it('asks before leaving with unsaved changes', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const router = open('/types/hero');
    await screen.findByRole('button', { name: 'Save' });
    type('Title', 'Big Hero');
    await act(() => router.navigate('/types/accordion'));
    expect(confirm).toHaveBeenCalled();
    expect(router.state.location.pathname).toBe('/types/hero');
    confirm.mockRestore();
  });
});

describe('the preview of a block', () => {
  const sent = () => {
    const [url, options] = api.mock.calls.findLast(([url]) => url.endsWith('/preview'));
    return { url, ...JSON.parse(options.body) };
  };
  const form = () => within(screen.getByRole('region', { name: 'Form preview' }));

  it('shows sample content made from the names of the fields', async () => {
    open('/types/accordion');
    fireEvent.click(await screen.findByRole('button', { name: 'Preview' }));
    const item = (openByDefault) => ({
      heading: { text: 'Heading', level: 'h2' },
      body: [{ text: '<p>Content</p>' }],
      openByDefault,
    });
    await waitFor(() => expect(document.querySelector('iframe').srcdoc).toContain('Rendered'));
    expect(document.querySelector('iframe').getAttribute('sandbox')).toBe('allow-scripts');
    expect(sent()).toMatchObject({
      url: '/editor/types/accordion/preview',
      fields: { items: [item(true), item(false), item(false)], allowMultipleOpen: false },
      draft: { template: file('accordion', 'template.hbs'), usedIn: ['page.body'] },
    });
    expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(true);
  });

  it('follows what is typed in the form, without anything to save', async () => {
    open('/types/hero');
    fireEvent.click(await screen.findByRole('button', { name: 'Preview' }));
    fireEvent.change(form().getByLabelText(/^Headline/), { target: { value: 'Welcome' } });
    await waitFor(() => expect(sent().fields.headline.text).toBe('Welcome'));
    expect(screen.getByRole('button', { name: 'Save' }).disabled).toBe(true);
    expect(saves()).toEqual([]);
  });

  it('is empty after a reset', async () => {
    open('/types/accordion');
    fireEvent.click(await screen.findByRole('button', { name: 'Preview' }));
    preview = { html: '<!DOCTYPE html>', blank: true };
    fireEvent.click(form().getByRole('button', { name: 'Reset' }));
    expect(form().queryAllByRole('listitem')).toEqual([]);
    expect(await screen.findByText('Fill in the form to see the block.')).toBeTruthy();
    expect(sent().fields).toEqual({ style: 'lines', allowMultipleOpen: false });
  });

  it('is only there for blocks', async () => {
    open('/types/page');
    await screen.findByRole('button', { name: 'Save' });
    expect(screen.queryByRole('button', { name: 'Preview' })).toBe(null);
    expect(screen.queryByRole('button', { name: 'Reset' })).toBe(null);
  });
});

describe('where types are read-only', () => {
  beforeEach(() => {
    editable = false;
  });

  it('shows a type, including the fields inside a list, without letting it change', async () => {
    open('/types/accordion');
    expect(await screen.findByText(/can't be edited on this server/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'How to edit content types' }).getAttribute('href')).toBe('/docs/content-types');
    expect(screen.queryByRole('button', { name: 'Save' })).toBe(null);
    expect(screen.queryByRole('button', { name: 'Add field' })).toBe(null);
    await act(() => new Promise((resolve) => setTimeout(resolve, 50))); // dnd-kit labels rows late
    fireEvent.click(screen.getByRole('button', { name: /^Accordion items/ }));
    fireEvent.click(screen.getAllByRole('button', { name: /^Heading/ })[0]); // the others are in the form
    for (const input of screen.getAllByLabelText('Label')) {
      expect(input.matches(':disabled')).toBe(true);
    }
  });

  it('has no create screen', async () => {
    open('/types/new');
    expect(await screen.findByText(/can't be created on this server/)).toBeTruthy();
  });

  it('sends other roles back to pages', async () => {
    open('/types/hero', { canSeeTypes: false });
    expect(await screen.findByText('Pages')).toBeTruthy();
  });
});
