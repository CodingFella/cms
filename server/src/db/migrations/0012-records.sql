-- Stories and people are pages that show in lists instead of the page tree.
-- `collection` is their content type's name, and NULL for everything else.

ALTER TABLE entries ADD COLUMN collection TEXT;

CREATE INDEX idx_entries_collection
  ON entries(collection, parent_id) WHERE collection IS NOT NULL;

-- A page and a story below the same page can't share a URL, so the content type
-- no longer counts.
DROP INDEX idx_pages_unique_slug;
CREATE UNIQUE INDEX idx_pages_unique_slug
  ON entries(coalesce(parent_id, ''), slug)
  WHERE entry_type = 'page' AND slug IS NOT NULL AND deleted_at IS NULL;

-- What lists find and sort them by, worked out from their fields on every save.
-- `live` is 1 for the approved fields and 0 for the draft, as in entry_terms.
CREATE TABLE record_index (
  entry_id      TEXT NOT NULL REFERENCES entries(id),
  live          INTEGER NOT NULL,
  collection    TEXT NOT NULL,
  title         TEXT NOT NULL,
  sort_name     TEXT NOT NULL,
  -- Dates like 2026-05-31, '' for none
  publish_date  TEXT NOT NULL,
  end_date      TEXT NOT NULL,
  PRIMARY KEY (entry_id, live)
) WITHOUT ROWID;

CREATE INDEX idx_record_index_date ON record_index(collection, live, publish_date);
CREATE INDEX idx_record_index_name ON record_index(collection, live, sort_name);
