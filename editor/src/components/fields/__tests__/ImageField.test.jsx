import { useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AuthContext } from '@/contexts/AuthContext';
import { FieldRenderer } from '@/components/fields/FieldRenderer';

const image = (id, filename, alt = '') => ({
  id,
  filename,
  alt,
  width: 100,
  height: 50,
  size: 2048,
  url: `/uploads/${id}/full.jpg`,
  src: `/uploads/${id}/full.jpg`,
  thumbnail: `/uploads/${id}/full.jpg`,
});

let library;
const api = vi.fn(async (url, { method = 'GET', body, headers } = {}) => {
  const id = url.split('/')[3];
  if (method === 'POST') {
    const added = image('med_new', decodeURIComponent(headers['X-Filename']));
    library = [added, ...library];
    return { data: added };
  }
  if (id) {
    const found = library.find((m) => m.id === id);
    if (!found) throw new Error('This image no longer exists');
    if (method === 'PATCH') Object.assign(found, body);
    return { data: { ...found, usage: [] } };
  }
  return { data: library, total: library.length };
});
vi.mock('@/hooks/useApi', () => ({ useApi: () => api }));

beforeEach(() => {
  library = [image('med_1', 'church.jpg', 'A church'), image('med_2', 'palms.jpg')];
  api.mockClear();
});

function show({ initial = '', role = 'editor' } = {}) {
  const onChange = vi.fn();
  function Host() {
    const [value, setValue] = useState(initial);
    return (
      <FieldRenderer
        name="photo"
        schema={{ type: 'image', label: 'Photo' }}
        value={value}
        onChange={(next) => {
          onChange(next);
          setValue(next);
        }}
      />
    );
  }
  render(
    <AuthContext.Provider value={{ user: { role } }}>
      <MemoryRouter>
        <Host />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
  return onChange;
}

const click = (name) => fireEvent.click(screen.getByRole('button', { name }));

describe('ImageField', () => {
  it('stores the ID of the image picked, and can be emptied', async () => {
    const onChange = show();
    click('Choose an image');
    fireEvent.click(await screen.findByRole('button', { name: /church\.jpg/ }));

    expect(onChange).toHaveBeenLastCalledWith('med_1');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Alt text: A church')).toBeTruthy();

    click('Remove');
    expect(onChange).toHaveBeenLastCalledWith('');
    expect(screen.getByRole('button', { name: 'Choose an image' })).toBeTruthy();
  });

  it('uses a single uploaded image right away', async () => {
    const onChange = show();
    click('Choose an image');
    const file = new File(['x'], 'nové.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByLabelText('Choose images to upload'), { target: { files: [file] } });

    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith('med_new'));
    const [, options] = api.mock.calls.find(([, o]) => o?.method === 'POST');
    expect(options.body).toBe(file);
    expect(screen.getByText('nové.jpg')).toBeTruthy();
  });

  it('says which files failed, and stays open', async () => {
    const onChange = show();
    click('Choose an image');
    api.mockImplementationOnce(async () => {
      throw new Error('Use a JPEG, PNG, WebP or GIF image');
    });
    const files = ['notes.txt', 'ok.jpg'].map((name) => new File(['x'], name));
    // The list request has already been made, so the first upload is the one refused.
    fireEvent.change(screen.getByLabelText('Choose images to upload'), { target: { files } });

    expect((await screen.findByRole('alert')).textContent).toBe(
      'notes.txt: Use a JPEG, PNG, WebP or GIF image',
    );
    expect(await screen.findByRole('button', { name: /ok\.jpg/ })).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('saves alt text on the image, without changing the field', async () => {
    const onChange = show({ initial: 'med_2' });
    expect(await screen.findByText('No alt text')).toBeTruthy();
    click('Edit alt text');

    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.queryByRole('button', { name: 'Delete image' })).toBeNull();
    fireEvent.change(dialog.getByLabelText('Alt text'), { target: { value: 'Palm trees' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Alt text: Palm trees')).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('can replace an image that was deleted', async () => {
    show({ initial: 'med_gone' });
    expect(await screen.findByText('This image no longer exists')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Edit alt text' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Change' })).toBeTruthy();
  });

  it('is read-only for viewers', async () => {
    show({ initial: 'med_1', role: 'viewer' });
    expect(await screen.findByText('church.jpg')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
