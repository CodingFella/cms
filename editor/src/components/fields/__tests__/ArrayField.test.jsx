import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AuthContext } from '@/contexts/AuthContext';
import { ArrayField } from '@/components/fields/ArrayField';

const image = (id) => ({ id, filename: `${id}.jpg`, alt: '', thumbnail: `/uploads/${id}/small.jpg` });
const api = vi.fn(async (url) => {
  const ids = new URLSearchParams(url.split('?')[1]).get('ids');
  const data = (ids ? ids.split(',') : ['m1', 'm2', 'm3']).filter((id) => id !== 'gone').map(image);
  return { data, total: data.length };
});
vi.mock('@/hooks/useApi', () => ({ useApi: () => api }));

const schema = {
  type: 'list',
  label: 'Items',
  minItems: 1,
  maxItems: 4,
  of: {
    type: 'object',
    fields: {
      heading: { type: 'text', label: 'Heading' },
      open: { type: 'boolean', label: 'Open', default: false },
    },
  },
};

function List({ initial = ['One', 'Two', 'Three'], ...props }) {
  const [value, setValue] = useState(initial.map((heading) => ({ heading })));
  return <ArrayField name="items" schema={schema} value={value} onChange={setValue} {...props} />;
}

const row = (name) => screen.getByRole('button', { name });
const choose = (name, action) => {
  fireEvent.click(row(`Options for ${name}`));
  fireEvent.click(row(action));
};
const titles = () =>
  screen.getAllByRole('button', { name: /^Options for/ }).map((b) => b.getAttribute('aria-label').slice(12));
const openRows = () =>
  screen
    .getAllByRole('button', { expanded: true })
    .filter((button) => !button.getAttribute('aria-label'))
    .map((button) => button.textContent);

describe('ArrayField', () => {
  it('labels its own controls when two lists have the same fields', () => {
    render(
      <>
        <List initial={['First']} />
        <List initial={['Second']} />
      </>,
    );
    fireEvent.click(row('First'));
    fireEvent.click(row('Second'));
    expect(screen.getAllByLabelText('Heading').map((input) => input.value)).toEqual(['First', 'Second']);
  });

  it('starts with every item closed', () => {
    render(<List />);
    expect(screen.queryByRole('button', { expanded: true })).toBeNull();
    expect(screen.queryByLabelText('Heading')).toBeNull();
  });

  it('opens one item at a time, and closes it again', () => {
    render(<List />);
    fireEvent.click(row('One'));
    fireEvent.click(row('Two'));
    expect(openRows()).toEqual(['Two']);
    expect(screen.getByLabelText('Heading').value).toBe('Two');
    fireEvent.click(row('Two'));
    expect(screen.queryByLabelText('Heading')).toBeNull();
  });

  it('opens a new item, until the list is full', () => {
    render(<List />);
    fireEvent.click(row('Add item'));
    expect(openRows()).toEqual(['Item 4']);
    expect(screen.queryByRole('button', { name: 'Add item' })).toBeNull();
    expect(screen.getByText('Remove an item to add another')).toBeTruthy();
    expect(screen.getByText('4 of 4')).toBeTruthy();
    expect(document.activeElement).toBe(row('Item 4')); // the button that had it is gone
  });

  it('keeps the same item open when an earlier one is deleted', () => {
    render(<List />);
    fireEvent.click(row('Three'));
    choose('One', 'Remove');
    expect(openRows()).toEqual(['Three']);
    expect(screen.getByLabelText('Heading').value).toBe('Three');
  });

  it('opens nothing else when the open item is deleted', () => {
    render(<List />);
    fireEvent.click(row('Two'));
    choose('Two', 'Remove');
    expect(screen.queryByRole('button', { expanded: true })).toBeNull();
  });

  it("can't delete below the minimum", () => {
    render(<List initial={['Only']} />);
    choose('Only', /^Remove/);
    expect(row(/^Remove/).textContent).toBe('RemoveAt least 1');
    expect(row(/^Remove/).getAttribute('aria-disabled')).toBe('true');
    expect(titles()).toEqual(['Only']);
  });

  it.each([
    [{ minItems: 1, maxItems: 3 }, 'Minimum 1. Maximum 3.', '3 of 3'],
    [{ maxItems: 5 }, 'Maximum 5.', '3 of 5'],
    [{ minItems: 2 }, 'Minimum 2.', null],
    [{ minItems: 1 }, null, null],
  ])('says how many items it takes: %j', (limits, text, count) => {
    render(<List schema={{ ...schema, minItems: undefined, maxItems: undefined, ...limits }} />);
    expect(screen.queryByText(/^(Minimum|Maximum)/)?.textContent ?? null).toBe(text);
    expect(screen.queryByText(/^\d of \d$/)?.textContent ?? null).toBe(count);
  });

  it('moves an item by menu, which stays open until Escape', () => {
    render(<List />);
    fireEvent.click(row('Two'));
    choose('Three', 'Move up');
    expect(titles()).toEqual(['One', 'Three', 'Two']);
    expect(screen.getByLabelText('Heading').value).toBe('Two'); // the same item is still open
    expect(screen.getByText('Three: 2 of 3')).toBeTruthy();
    fireEvent.click(row('Move up'));
    fireEvent.click(row('Move up'));
    expect(titles()).toEqual(['Three', 'One', 'Two']);
    expect(row('Move up').getAttribute('aria-disabled')).toBe('true');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('button', { name: 'Move up' })).toBeNull();
    expect(document.activeElement).toBe(row('Options for Three'));
  });

  it('moves an item with Alt and an arrow key, but not from its fields', () => {
    render(<List />);
    fireEvent.keyDown(row('One'), { key: 'ArrowDown', altKey: true });
    expect(titles()).toEqual(['Two', 'One', 'Three']);
    fireEvent.click(row('One'));
    fireEvent.keyDown(screen.getByLabelText('Heading'), { key: 'ArrowDown', altKey: true });
    fireEvent.keyDown(row('One'), { key: 'ArrowDown' });
    expect(titles()).toEqual(['Two', 'One', 'Three']);
  });

  describe('setting an option for all items', () => {
    const styled = {
      type: 'list',
      label: 'Buttons',
      of: {
        type: 'object',
        fields: {
          heading: { type: 'text', label: 'Label' },
          style: {
            type: 'enum',
            label: 'Style',
            values: ['primary', 'secondary'],
            labels: { primary: 'Primary', secondary: 'Secondary' },
            default: 'secondary',
            setAll: true,
          },
        },
      },
    };
    function Buttons({ styles, onChange }) {
      const [value, setValue] = useState(
        styles.map((style, i) => ({ heading: `B${i}`, ...(style && { style }) })),
      );
      function change(next) {
        setValue(next);
        onChange(next.map((item) => item.style));
      }
      return <ArrayField name="items" schema={styled} value={value} onChange={change} />;
    }
    const all = () => screen.getByLabelText('Style for all');
    const choose = (value) => fireEvent.change(all(), { target: { value } });

    it('warns what will be replaced, then changes every item', () => {
      const onChange = vi.fn();
      render(<Buttons styles={['primary', 'secondary', undefined]} onChange={onChange} />);
      expect(all().selectedOptions[0].textContent).toBe('Mixed');
      choose('primary');
      const dialog = screen.getByRole('dialog', { name: 'Make all 3 buttons Primary?' });
      expect(dialog.textContent).toContain('This replaces what you selected for 2 Secondary.');
      fireEvent.click(row('Change all'));
      expect(onChange).toHaveBeenCalledExactlyOnceWith(['primary', 'primary', 'primary']);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(all().value).toBe('primary');
    });

    it('changes nothing when cancelled', () => {
      const onChange = vi.fn();
      render(<Buttons styles={['primary', 'primary']} onChange={onChange} />);
      choose('secondary');
      fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(onChange).not.toHaveBeenCalled();
      expect(all().value).toBe('primary');
    });

    it('gives a new item the option the others share, or the default', () => {
      const onChange = vi.fn();
      const { unmount } = render(<Buttons styles={['primary', 'primary']} onChange={onChange} />);
      fireEvent.click(row('Add item'));
      expect(onChange).toHaveBeenLastCalledWith(['primary', 'primary', 'primary']);
      unmount();
      render(<Buttons styles={['primary', 'secondary']} onChange={onChange} />);
      fireEvent.click(row('Add item'));
      expect(onChange).toHaveBeenLastCalledWith(['primary', 'secondary', 'secondary']);
    });

    it('is left out for a single item', () => {
      render(<Buttons styles={['primary']} />);
      expect(screen.queryByLabelText('Style for all')).toBeNull();
    });
  });

  it('shows an error on the closed row, then on the control', () => {
    render(<List itemErrors={{ '1.heading': 'Too long' }} />);
    expect(screen.getByText('Heading: Too long').closest('[role="listitem"]').textContent).toContain('Two');
    fireEvent.click(row('Two'));
    expect(screen.queryByText('Heading: Too long')).toBeNull();
    expect(screen.getByText('Too long')).toBeTruthy();
  });
});

describe('a list of photos', () => {
  const photos = {
    type: 'list',
    label: 'Photos',
    itemLabel: 'photo',
    maxItems: 4,
    of: {
      type: 'object',
      fields: {
        image: { type: 'image', label: 'Photo', required: true },
        caption: { type: 'text', label: 'Caption' },
      },
    },
  };
  function show(initial, { role = 'editor', schema: used = photos } = {}) {
    const onChange = vi.fn();
    function Photos() {
      const [value, setValue] = useState(initial);
      const change = (items) => {
        onChange(items);
        setValue(items);
      };
      return <ArrayField name="items" schema={used} value={value} onChange={change} />;
    }
    const { container } = render(
      <AuthContext.Provider value={{ user: { role } }}>
        <Photos />
      </AuthContext.Provider>,
    );
    const pictures = () => [...container.querySelectorAll('[data-row] img')].map((img) => img.getAttribute('src'));
    return { pictures, items: () => onChange.mock.lastCall[0] };
  }

  it('shows each photo in its row, and asks once for those that are gone', async () => {
    api.mockClear();
    const { pictures } = show([{ image: 'm1', caption: 'Ann' }, { image: 'gone' }, {}]);
    await waitFor(() => expect(pictures()).toEqual(['/uploads/m1/small.jpg']));
    expect(titles()).toEqual(['Ann', 'Photo 2', 'Photo 3']);
    expect(api).toHaveBeenCalledTimes(1);
  });

  it('adds several at once, in the order they were picked, up to the limit', async () => {
    const { items } = show([{ image: 'm0' }, { image: 'm0' }]);
    fireEvent.click(row('Add photos'));
    const tile = (id) => screen.findByRole('button', { name: new RegExp(`${id}.jpg`) });
    fireEvent.click(await tile('m3'));
    fireEvent.click(await tile('m2'));
    expect((await tile('m3')).getAttribute('aria-pressed')).toBe('true');
    expect((await tile('m1')).disabled).toBe(true);
    fireEvent.click(row('Add 2 photos'));
    expect(items().map((item) => item.image)).toEqual(['m0', 'm0', 'm3', 'm2']);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('button', { expanded: true })).toBeNull();
  });

  it('adds one at a time when items need more than a photo', () => {
    const { heading } = schema.of.fields;
    const fields = { ...photos.of.fields, heading: { ...heading, required: true } };
    show([], { schema: { ...photos, of: { type: 'object', fields } } });
    fireEvent.click(row('Add photo'));
    expect(openRows()).toEqual(['Photo 1']);
  });
});
