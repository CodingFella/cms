-- Pages need their own URL, not their own name: /law/contact and
-- /engineering/contact can both exist. So a slug only has to be unique among the
-- pages below the same page. NULL (the top level) would never count as the same.

DROP INDEX idx_pages_unique_slug;
CREATE UNIQUE INDEX idx_pages_unique_slug
  ON entries(content_type_id, coalesce(parent_id, ''), slug)
  WHERE entry_type = 'page' AND slug IS NOT NULL AND deleted_at IS NULL;
