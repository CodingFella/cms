import { describe, it, expect } from 'vitest';
import { arrayMove, dropEdgeFor } from '@/utils/sorting';

describe('arrayMove', () => {
  it('lands on the hovered index in both directions', () => {
    expect(arrayMove([0, 1, 2, 3], 1, 3)).toEqual([0, 2, 3, 1]);
    expect(arrayMove([0, 1, 2, 3], 3, 1)).toEqual([0, 3, 1, 2]);
  });
});

describe('dropEdgeFor', () => {
  it('marks the hovered row on the side the item lands', () => {
    expect(dropEdgeFor(3, 1, 3)).toBe('bottom');
    expect(dropEdgeFor(1, 3, 1)).toBe('top');
  });
  it('marks nothing on other rows or without a move', () => {
    expect(dropEdgeFor(2, 1, 3)).toBe(null);
    expect(dropEdgeFor(1, 1, 1)).toBe(null);
    expect(dropEdgeFor(1, null, null)).toBe(null);
  });
});
