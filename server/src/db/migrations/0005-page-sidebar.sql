-- Sidebar blocks used to sit among a page's body blocks. They now have their
-- own list, `sidebar`, and `hasSidebar` says whether it shows. Every revision is
-- changed too, because live pages render their approved one.

CREATE TEMP TABLE side_blocks AS
  SELECT entries.id FROM entries
  JOIN content_types ON content_types.id = entries.content_type_id
  WHERE content_types.name IN ('sidebar', 'side-card');

UPDATE entries
SET fields = json_set(
  fields,
  '$.hasSidebar', json('true'),
  '$.sidebar', json((
    SELECT json_group_array(json(value)) FROM (
      SELECT value FROM json_each(entries.fields, '$.body')
      WHERE coalesce(json_extract(value, '$.row[0].blockId'), '') IN (SELECT id FROM side_blocks)
      ORDER BY key))),
  '$.body', json((
    SELECT json_group_array(json(value)) FROM (
      SELECT value FROM json_each(entries.fields, '$.body')
      WHERE coalesce(json_extract(value, '$.row[0].blockId'), '') NOT IN (SELECT id FROM side_blocks)
      ORDER BY key))))
WHERE entry_type = 'page' AND EXISTS (
  SELECT 1 FROM json_each(entries.fields, '$.body')
  WHERE json_extract(value, '$.row[0].blockId') IN (SELECT id FROM side_blocks));

UPDATE revisions
SET fields = json_set(
  fields,
  '$.hasSidebar', json('true'),
  '$.sidebar', json((
    SELECT json_group_array(json(value)) FROM (
      SELECT value FROM json_each(revisions.fields, '$.body')
      WHERE coalesce(json_extract(value, '$.row[0].blockId'), '') IN (SELECT id FROM side_blocks)
      ORDER BY key))),
  '$.body', json((
    SELECT json_group_array(json(value)) FROM (
      SELECT value FROM json_each(revisions.fields, '$.body')
      WHERE coalesce(json_extract(value, '$.row[0].blockId'), '') NOT IN (SELECT id FROM side_blocks)
      ORDER BY key))))
WHERE entry_id IN (SELECT id FROM entries WHERE entry_type = 'page') AND EXISTS (
  SELECT 1 FROM json_each(revisions.fields, '$.body')
  WHERE json_extract(value, '$.row[0].blockId') IN (SELECT id FROM side_blocks));

DROP TABLE side_blocks;
