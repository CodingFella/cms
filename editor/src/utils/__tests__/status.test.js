// editor/src/utils/__tests__/status.test.js

import { describe, it, expect } from 'vitest';
import { getDisplayStatus } from '@/utils/status';

const page = (overrides) => ({
  approved_revision_id: 'rev_1',
  unpublished_changes: false,
  deleted_at: null,
  ...overrides,
});

describe('getDisplayStatus', () => {
  it('P: live with nothing newer', () => {
    expect(getDisplayStatus(page()).letter).toBe('P');
  });

  it('M: live, with newer edits on it or its blocks', () => {
    expect(getDisplayStatus(page({ unpublished_changes: true })).letter).toBe('M');
  });

  it('U: never approved', () => {
    const s = getDisplayStatus(page({ approved_revision_id: null, unpublished_changes: true }));
    expect(s.letter).toBe('U');
  });

  it('D: deleted wins over everything', () => {
    expect(getDisplayStatus(page({ deleted_at: 'now' })).letter).toBe('D');
  });
});
