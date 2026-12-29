-- Where a published page is live. `slug`, `path` and `parent_id` hold the draft;
-- approving a page copies them here, so visitors keep the old URL until then.
-- All NULL until a page is first approved, and for everything but pages.

ALTER TABLE entries ADD COLUMN live_slug TEXT;
ALTER TABLE entries ADD COLUMN live_parent_id TEXT REFERENCES entries(id);
ALTER TABLE entries ADD COLUMN live_path TEXT;

UPDATE entries
SET live_slug = slug, live_parent_id = parent_id, live_path = path
WHERE entry_type = 'page' AND approved_revision_id IS NOT NULL;

CREATE INDEX idx_entries_live_path
  ON entries(live_path) WHERE live_path IS NOT NULL;
