-- The media library: one row per uploaded image. The files are on disk, in a
-- folder named after the id (see media/storage.js). Image fields store the id.

CREATE TABLE media (
  id             TEXT PRIMARY KEY,

  -- Name of the uploaded file. Only for people to read and search.
  filename       TEXT NOT NULL,

  -- Describes the image to people who can't see it. Shared by every page that
  -- uses the image. Empty means nobody wrote one, or the image is decoration.
  alt            TEXT NOT NULL DEFAULT '',

  -- About the full-size file
  extension      TEXT NOT NULL,
  size           INTEGER NOT NULL,
  width          INTEGER NOT NULL,
  height         INTEGER NOT NULL,

  -- JSON list of the widths of the resized copies, smallest first
  variant_widths TEXT NOT NULL DEFAULT '[]',

  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);

CREATE INDEX idx_media_created ON media(created_at);
