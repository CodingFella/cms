// editor/src/utils/__tests__/status.test.js

import { describe, it, expect } from 'vitest';
import { getCompositionStatus, getDisplayStatus, needsApproval } from '@/utils/status';

const entry = (over) => ({
  status: 'pending',
  approved_revision_id: null,
  latest_revision_id: 'rev_2',
  deleted_at: null,
  ...over,
});

describe('getDisplayStatus', () => {
  it('P — approved and the approved revision is the latest', () => {
    const s = getDisplayStatus(
      entry({ status: 'approved', approved_revision_id: 'rev_2' }),
    );
    expect(s.letter).toBe('P');
  });

  it('M — a live approved revision with newer edits pending', () => {
    const s = getDisplayStatus(
      entry({ status: 'pending', approved_revision_id: 'rev_1' }),
    );
    expect(s.letter).toBe('M');
  });

  it('U — never approved', () => {
    expect(getDisplayStatus(entry()).letter).toBe('U');
  });

  it('D — deleted wins over everything', () => {
    const s = getDisplayStatus(
      entry({ status: 'approved', approved_revision_id: 'rev_2', deleted_at: 'now' }),
    );
    expect(s.letter).toBe('D');
  });

  // Regression: CompositionEditor computes the approval state from every block
  // BEFORE gating on blocksLoading, so it calls this with entries that haven't
  // been fetched yet. Throwing here blank-screened the whole editor.
  it('reports Unknown for an entry that has not loaded', () => {
    expect(getDisplayStatus(undefined).letter).toBe('?');
    expect(getDisplayStatus(null).letter).toBe('?');
    expect(getDisplayStatus(null).label).toBe('Unknown');
  });
});

describe('needsApproval', () => {
  it('is false for Published', () => {
    expect(
      needsApproval(entry({ status: 'approved', approved_revision_id: 'rev_2' })),
    ).toBe(false);
  });

  it('is true for Modified and Unpublished', () => {
    expect(needsApproval(entry({ approved_revision_id: 'rev_1' }))).toBe(true);
    expect(needsApproval(entry())).toBe(true);
  });

  it('is false for an entry that has not loaded', () => {
    expect(needsApproval(undefined)).toBe(false);
    expect(needsApproval(null)).toBe(false);
  });
});

describe('getCompositionStatus', () => {
  const published = entry({ status: 'approved', approved_revision_id: 'rev_2' });

  it('is Published only when every loaded block is too', () => {
    expect(getCompositionStatus(published, [published, undefined]).letter).toBe('P');
    expect(getCompositionStatus(published, [published, entry()]).letter).toBe('M');
  });

  it('keeps the entry status when the entry itself is not published', () => {
    expect(getCompositionStatus(entry(), [entry()]).letter).toBe('U');
  });
});
