-- The order of the pages and links below the same page, set by hand. Until now
-- the editor listed the newest first, so that is the order to start with.
-- Order is structure, not content: it has no draft and changes the live site at
-- once.

ALTER TABLE entries ADD COLUMN position INTEGER NOT NULL DEFAULT 0;

WITH ordered AS (
  SELECT id, row_number() OVER (PARTITION BY parent_id ORDER BY created_at DESC, rowid) AS n
  FROM entries WHERE entry_type = 'page' AND deleted_at IS NULL)
UPDATE entries SET position = (SELECT n FROM ordered WHERE ordered.id = entries.id)
WHERE id IN (SELECT id FROM ordered);
