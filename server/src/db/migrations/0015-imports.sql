-- What was imported from where, so that importing again updates it instead of
-- adding it twice, and leaves alone what was edited here since.

CREATE TABLE imports (
  source        TEXT PRIMARY KEY,   -- e.g. "t4:13104", or the address of a photo
  target_id     TEXT NOT NULL,      -- An entry or an image
  hash          TEXT NOT NULL DEFAULT '',
  -- When the entry was last saved by an import. Newer than this = edited here
  saved_at      TEXT NOT NULL
);

CREATE INDEX idx_imports_target ON imports(target_id);
