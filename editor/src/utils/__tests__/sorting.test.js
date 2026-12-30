import { describe, it, expect } from 'vitest';
import { arrayMove, dropDistance, dropEdgeFor } from '@/utils/sorting';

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

describe('dropDistance', () => {
  // Three rows with a tall one in the middle; the last is being dragged up.
  const rows = [{ top: 0, bottom: 40 }, { top: 50, bottom: 1050 }, { top: 1060, bottom: 1100 }];
  const nearest = (y, from) => {
    const distances = rows.map((row, i) => dropDistance(y, row, i, from));
    return distances.indexOf(Math.min(...distances));
  };

  it('picks the row whose drop line is nearest, however tall the rows are', () => {
    expect(nearest(900, 2)).toBe(2);
    expect(nearest(300, 2)).toBe(1);
    expect(nearest(10, 2)).toBe(0);
    expect(nearest(300, 0)).toBe(0);
    expect(nearest(900, 0)).toBe(1);
  });
});
