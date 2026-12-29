-- Links sit among the pages of the page tree, as entries of the type 'link'.
-- SQLite can't change the CHECK that lists the types, so the table is made anew.
-- Needs foreign keys off, which initDatabase sees to.

CREATE TABLE entries_new (
  id            TEXT PRIMARY KEY,
  content_type_id TEXT NOT NULL REFERENCES content_types(id),
  -- Denormalized from content_types.entry_type for fast queries without joins
  entry_type    TEXT NOT NULL DEFAULT 'block'
  CHECK(entry_type IN ('page', 'link', 'block', 'layout', 'container')),
  -- Pages: the last part of the URL. Layouts: a readable name. Others: NULL
  slug          TEXT,
  -- 'pending', 'approved' or 'inactive'
  status        TEXT NOT NULL DEFAULT 'pending',
  -- All field values as a JSON string
  fields        TEXT NOT NULL DEFAULT '{}',
  -- Pages only: the URL, worked out from the pages above
  path          TEXT,
  -- Pages and links: the page above (NULL = top level). Blocks: the page or
  -- layout they are on
  parent_id     TEXT REFERENCES entries(id),
  layout_id     TEXT REFERENCES entries(id),
  overrides     TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  approved_at   TEXT,
  approved_revision_id TEXT REFERENCES revisions(id),
  deleted_at    TEXT,
  -- Where a published page is live (see 0003)
  live_slug     TEXT,
  live_parent_id TEXT REFERENCES entries(id),
  live_path     TEXT,
  -- Pages and links: the place among those below the same page (see 0006)
  position      INTEGER NOT NULL DEFAULT 0
);

INSERT INTO entries_new (
  id, content_type_id, entry_type, slug, status, fields, path, parent_id, layout_id, overrides,
  created_at, updated_at, approved_at, approved_revision_id, deleted_at, live_slug, live_parent_id, live_path, position)
SELECT
  id, content_type_id, entry_type, slug, status, fields, path, parent_id, layout_id, overrides,
  created_at, updated_at, approved_at, approved_revision_id, deleted_at, live_slug, live_parent_id, live_path, position
FROM entries ORDER BY rowid;

DROP TABLE entries;
ALTER TABLE entries_new RENAME TO entries;

CREATE UNIQUE INDEX idx_pages_unique_slug
  ON entries(content_type_id, slug)
  WHERE entry_type = 'page' AND slug IS NOT NULL AND deleted_at IS NULL;
CREATE UNIQUE INDEX idx_layouts_unique_slug
  ON entries(content_type_id, slug)
  WHERE entry_type = 'layout' AND slug IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_entries_type_status
  ON entries(entry_type, status);
CREATE INDEX idx_entries_ct_status
  ON entries(content_type_id, status);
CREATE INDEX idx_entries_path
  ON entries(path) WHERE path IS NOT NULL;
CREATE INDEX idx_entries_parent
  ON entries(parent_id) WHERE parent_id IS NOT NULL;
CREATE INDEX idx_entries_approved_revision
  ON entries(approved_revision_id)
  WHERE approved_revision_id IS NOT NULL;
CREATE INDEX idx_entries_live_path
  ON entries(live_path) WHERE live_path IS NOT NULL;
