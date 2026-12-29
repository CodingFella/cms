-- 001-initial-schema.sql
-- Creates the core tables for the CMS.
-- Uses IF NOT EXISTS because databases made before user_version was tracked
-- run it once more.

-- =============================================================================
-- CONTENT TYPES
-- Stable registry of content types. The Type Loader populates this on startup.
-- Entries reference content_type_id (stable) instead of the folder name (can rename).
-- =============================================================================

CREATE TABLE IF NOT EXISTS content_types (
  -- Stable ID that never changes, even if the folder is renamed
  id            TEXT PRIMARY KEY,

  -- Current folder name in content-types/ (e.g., "hero", "page", "layout")
  name          TEXT NOT NULL UNIQUE,

  -- What kind of entries this type produces: 'page', 'block', or 'layout'
  -- Determined by the Type Loader from the schema on startup.
  entry_type    TEXT NOT NULL DEFAULT 'block',

  -- When this type was first registered
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- =============================================================================
-- ENTRIES
-- One row per entry. Everything in the CMS is an entry:
--   Pages      (entry_type='page')    — URL-bearing, have layout + body grid
--   Blocks     (entry_type='block')   — placed on pages, have their own revisions
--   Layouts    (entry_type='layout')  — page shells with composition + slot
--
-- The `fields` column stores all field values as JSON because different
-- content types have different fields.
-- =============================================================================

CREATE TABLE IF NOT EXISTS entries (
  -- Unique ID (e.g., "ent_a1b2c3" for pages, "blk_d4e5f6" for blocks)
  id            TEXT PRIMARY KEY,

  -- Which content type this entry belongs to
  content_type_id TEXT NOT NULL REFERENCES content_types(id),

  -- What kind of entry this is: 'page', 'block', or 'layout'
  -- Denormalized from content_types.entry_type for fast queries without joins
  entry_type    TEXT NOT NULL DEFAULT 'block'
  CHECK(entry_type IN ('page', 'block', 'layout', 'container')),

  -- URL-safe identifier for pages and layouts. NULL for blocks.
  -- Pages: forms the URL path (/about/team). Must be unique per content type.
  -- Layouts: human-readable identifier (e.g., "main-layout").
  -- Blocks: NULL — blocks are identified by their ID, not a slug.
  slug          TEXT,

  -- Lifecycle status: 'pending', 'approved', or 'inactive'
  -- Only 'approved' entries are visible on the public site
  status        TEXT NOT NULL DEFAULT 'pending',

  -- All field values as a JSON string
  -- Simple:      {"headline": "Welcome", "subhead": "..."}
  -- Localized:   {"headline": {"en": "Welcome", "fr": "Bienvenue"}}
  -- Composition: {"body": [{"row": [{"blockId": "blk_x", "span": 12}]}]}
  fields        TEXT NOT NULL DEFAULT '{}',

  -- Materialized URL path for pages (e.g., "/about/team")
  -- Computed from the parent chain. NULL for blocks and layouts.
  path          TEXT,

  -- Parent reference. Meaning depends on entry type:
  --   Pages:  parent page in the tree (NULL = top-level)
  --   Blocks: the page this block belongs to (for lookups + cascade delete)
  --   Layouts: NULL
  parent_id     TEXT REFERENCES entries(id),

  -- Layout reference for pages. NULL = inherit from parent page or site default.
  layout_id     TEXT REFERENCES entries(id),

  -- JSON map of per-page field overrides on inherited layout blocks
  -- e.g., {"0": {"subtitle": {"en": "Custom Title"}}}
  overrides     TEXT,

  -- Timestamps
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  approved_at   TEXT,

  approved_revision_id TEXT REFERENCES revisions(id),

  -- Soft delete
  deleted_at    TEXT
);

-- =============================================================================
-- REVISIONS
-- Append-only history. Every save creates a new row.
-- Stores full snapshots so restoration is a simple copy.
-- =============================================================================

CREATE TABLE IF NOT EXISTS revisions (
  id            TEXT PRIMARY KEY,
  entry_id      TEXT NOT NULL REFERENCES entries(id),
  fields        TEXT NOT NULL,
  overrides     TEXT,
  editor_id     TEXT,
  ai_assisted   INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- =============================================================================
-- INDEXES
-- =============================================================================

-- Pages must have unique slugs within their content type.
-- Blocks don't have slugs (NULL), so this only applies to pages.
-- Soft-deleted pages don't block slug reuse.
CREATE UNIQUE INDEX IF NOT EXISTS idx_pages_unique_slug
  ON entries(content_type_id, slug)
  WHERE entry_type = 'page' AND slug IS NOT NULL AND deleted_at IS NULL;

-- Layouts should also have unique slugs (for identification in the editor)
CREATE UNIQUE INDEX IF NOT EXISTS idx_layouts_unique_slug
  ON entries(content_type_id, slug)
  WHERE entry_type = 'layout' AND slug IS NOT NULL AND deleted_at IS NULL;

-- Find entries by type + status (e.g., "all approved pages")
CREATE INDEX IF NOT EXISTS idx_entries_type_status
  ON entries(entry_type, status);

-- Find entries by content type + status (e.g., "all approved hero blocks")
CREATE INDEX IF NOT EXISTS idx_entries_ct_status
  ON entries(content_type_id, status);

-- Find a page by its URL path (e.g., GET /about/team)
CREATE INDEX IF NOT EXISTS idx_entries_path
  ON entries(path) WHERE path IS NOT NULL;

-- Find all blocks belonging to a page, or all child pages of a parent
CREATE INDEX IF NOT EXISTS idx_entries_parent
  ON entries(parent_id) WHERE parent_id IS NOT NULL;

-- Find all revisions for an entry, newest first
CREATE INDEX IF NOT EXISTS idx_revisions_entry
  ON revisions(entry_id, created_at);

-- Find all approved revisions
CREATE INDEX IF NOT EXISTS idx_entries_approved_revision
  ON entries(approved_revision_id)
  WHERE approved_revision_id IS NOT NULL;