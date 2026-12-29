-- What is right below a page, for the page tree, menus and publishing. A section
-- can have thousands of stories below it, and few pages: `collection` tells them
-- apart without reading each row.

DROP INDEX idx_entries_parent;
CREATE INDEX idx_entries_parent
  ON entries(parent_id, collection) WHERE parent_id IS NOT NULL;
CREATE INDEX idx_entries_live_parent
  ON entries(live_parent_id, collection) WHERE live_parent_id IS NOT NULL;
