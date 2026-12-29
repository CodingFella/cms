-- Whether a page has unpublished blocks is asked each time it is loaded, and must
-- not read the thousands of stories that can be below it too. The conditions must
-- stay the ones of PENDING_BLOCKS in models/entries.js, or it isn't used.

CREATE INDEX idx_entries_pending_blocks ON entries(parent_id)
  WHERE entry_type IN ('block', 'container') AND status = 'pending' AND deleted_at IS NULL;
