-- Terms are what stories, people and lists are tagged with. taxonomies.json says
-- which taxonomies there are. A term has no draft: a change is live at once.

CREATE TABLE terms (
  id            TEXT PRIMARY KEY,
  taxonomy      TEXT NOT NULL,
  name          TEXT NOT NULL,
  slug          TEXT NOT NULL,
  -- The term above it. NULL = top level
  parent_id     TEXT REFERENCES terms(id),
  description   TEXT NOT NULL DEFAULT '',
  -- The page about this term, which it links to
  page_id       TEXT REFERENCES entries(id),
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  UNIQUE (taxonomy, slug)
);

CREATE INDEX idx_terms_parent ON terms(parent_id) WHERE parent_id IS NOT NULL;

-- Which entries have which terms, worked out from their fields on every save, so
-- that lists needn't read each entry. `live` is 1 for the approved fields and 0
-- for the draft.
CREATE TABLE entry_terms (
  entry_id      TEXT NOT NULL REFERENCES entries(id),
  term_id       TEXT NOT NULL REFERENCES terms(id),
  live          INTEGER NOT NULL,
  PRIMARY KEY (term_id, live, entry_id)
) WITHOUT ROWID;

CREATE INDEX idx_entry_terms_entry ON entry_terms(entry_id);
