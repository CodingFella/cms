// editor/src/hooks/__tests__/useCompositionBlocks.test.jsx

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useCompositionBlocks } from '@/hooks/useCompositionBlocks';

// The hook's only external dependency is useApi.
const api = vi.fn();
vi.mock('@/hooks/useApi', () => ({ useApi: () => api }));

const row = (blockId) => ({ row: [{ blockId, span: 12 }] });
const entryFor = (id) => ({ id, content_type_id: 'ct_hero', fields: {} });

/** Resolve a block fetch on demand, so we can inspect the in-flight render. */
function deferredApi() {
  const pending = new Map();
  api.mockImplementation((path) => {
    const id = path.split('/').pop();
    return new Promise((resolve) => pending.set(id, resolve));
  });
  return {
    resolve: (id) =>
      act(async () => {
        pending.get(id)({ data: entryFor(id) });
        pending.delete(id);
      }),
  };
}

beforeEach(() => {
  api.mockReset();
});

describe('useCompositionBlocks', () => {
  it('resolves each composition row into a block entry', async () => {
    api.mockImplementation(async (path) => ({
      data: entryFor(path.split('/').pop()),
    }));

    const { result } = renderHook(() =>
      useCompositionBlocks([row('b1'), row('b2')]),
    );

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.blocks).toHaveLength(2);
    expect(result.current.blocks.map((b) => b.id)).toEqual(['b1', 'b2']);
    expect(result.current.blocks[0].entry.id).toBe('b1');
    expect(result.current.blocks[0].span).toBe(12);
  });

  // The regression: consumers gate rendering on `loading` and then read
  // block.entry.content_type_id, so an unresolved block must never be visible
  // with loading already false — that blank-screened the editor.
  it('reports loading until every block in the composition has resolved', async () => {
    const deferred = deferredApi();

    const { result, rerender } = renderHook(({ rows }) => useCompositionBlocks(rows), {
      initialProps: { rows: [row('b1')] },
    });

    // First render, before anything is fetched.
    expect(result.current.loading).toBe(true);

    await deferred.resolve('b1');
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.blocks.every((b) => b.entry)).toBe(true);

    // Add a second block, as useAddBlock does — a new row appears in the
    // composition before its entry has been fetched. This must read as loading
    // on the very first render, not one render later.
    rerender({ rows: [row('b1'), row('b2')] });
    expect(result.current.loading).toBe(true);

    await deferred.resolve('b2');
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.blocks.every((b) => b.entry)).toBe(true);
  });

  it('stops loading and surfaces the error when a block fetch fails', async () => {
    api.mockRejectedValue(new Error('Network down'));

    const { result } = renderHook(() => useCompositionBlocks([row('b1')]));

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe('Network down');
    // Present but explicitly unavailable, so the caller can render a placeholder
    // instead of pairing the wrong row with the wrong block.
    expect(result.current.blocks).toHaveLength(1);
    expect(result.current.blocks[0].entry).toBeNull();
  });

  it('reorders from cache without refetching', async () => {
    api.mockImplementation(async (path) => ({
      data: entryFor(path.split('/').pop()),
    }));

    const { result, rerender } = renderHook(({ rows }) => useCompositionBlocks(rows), {
      initialProps: { rows: [row('b1'), row('b2')] },
    });

    await waitFor(() => expect(result.current.blocks).toHaveLength(2));
    expect(api).toHaveBeenCalledTimes(2);

    rerender({ rows: [row('b2'), row('b1')] });

    expect(result.current.blocks.map((b) => b.id)).toEqual(['b2', 'b1']);
    expect(api).toHaveBeenCalledTimes(2); // no refetch
    expect(result.current.loading).toBe(false);
  });

  it('updateBlock swaps an entry in place', async () => {
    api.mockImplementation(async (path) => ({
      data: entryFor(path.split('/').pop()),
    }));

    const { result } = renderHook(() => useCompositionBlocks([row('b1')]));
    await waitFor(() => expect(result.current.blocks).toHaveLength(1));

    const updated = { ...entryFor('b1'), fields: { headline: 'New' } };
    act(() => result.current.updateBlock('b1', updated));

    expect(result.current.blocks[0].entry.fields.headline).toBe('New');
  });

  it('refreshBlocks refetches the blocks currently in the composition', async () => {
    api.mockImplementation(async (path) => ({
      data: entryFor(path.split('/').pop()),
    }));

    const { result } = renderHook(() => useCompositionBlocks([row('b1')]));
    await waitFor(() => expect(result.current.blocks).toHaveLength(1));
    api.mockClear();

    await act(async () => {
      await result.current.refreshBlocks([row('b1')]);
    });

    expect(api).toHaveBeenCalledWith('/editor/entries/block/b1');
  });

  it('handles an empty composition', () => {
    const { result } = renderHook(() => useCompositionBlocks([]));

    expect(result.current.blocks).toEqual([]);
    expect(api).not.toHaveBeenCalled();
  });
});
