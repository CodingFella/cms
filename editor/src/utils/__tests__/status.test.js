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

  it('counts the errors in what is not live, and turns red', () => {
    const errors = { error_counts: { details: 0, body: 2 } };
    expect(getDisplayStatus(page({ ...errors, unpublished_changes: true }))).toMatchObject({
      letter: 'M',
      label: 'Modified, 2 errors',
      bg: 'bg-danger',
    });
    const one = { approved_revision_id: null, error_counts: { body: 1 } };
    expect(getDisplayStatus(page(one)).label).toBe('Unpublished, 1 error');
    expect(getDisplayStatus(page(errors)).label).toBe('Published');
    expect(getDisplayStatus(page({ unpublished_changes: true, error_counts: {} })).bg).toBe('bg-warning');
  });

  it('D: deleted wins over everything', () => {
    expect(getDisplayStatus(page({ deleted_at: 'now' })).letter).toBe('D');
  });
});
