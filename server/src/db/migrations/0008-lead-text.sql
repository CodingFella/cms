-- 0008-lead-text.sql
-- The intro block is now a lead paragraph in ordinary text. Each intro becomes
-- a rich-text-section in place, in its draft and in every revision, so pages
-- keep their lists of blocks and stay as published as they were.

-- Older databases may have had intros before the text type.
INSERT INTO content_types (id, name, entry_type)
SELECT 'ct_rich-text-section', 'rich-text-section', 'block'
WHERE EXISTS (SELECT 1 FROM content_types WHERE name = 'intro')
  AND NOT EXISTS (SELECT 1 FROM content_types WHERE name = 'rich-text-section');

-- An intro was plain text, so it is escaped to become HTML.
UPDATE revisions
SET fields = json_object(
  'body',
  CASE WHEN trim(coalesce(json_extract(fields, '$.text'), '')) = '' THEN ''
  ELSE '<p class="lead">' ||
    replace(replace(replace(json_extract(fields, '$.text'), '&', '&amp;'), '<', '&lt;'), '>', '&gt;') ||
    '</p>'
  END,
  'maxWidth', 'narrow')
WHERE entry_id IN (
  SELECT e.id FROM entries e JOIN content_types c ON c.id = e.content_type_id
  WHERE c.name = 'intro');

UPDATE entries
SET
  fields = json_object(
    'body',
    CASE WHEN trim(coalesce(json_extract(fields, '$.text'), '')) = '' THEN ''
    ELSE '<p class="lead">' ||
      replace(replace(replace(json_extract(fields, '$.text'), '&', '&amp;'), '<', '&lt;'), '>', '&gt;') ||
      '</p>'
    END,
    'maxWidth', 'narrow'),
  content_type_id = (SELECT id FROM content_types WHERE name = 'rich-text-section')
WHERE content_type_id = (SELECT id FROM content_types WHERE name = 'intro');

DELETE FROM content_types WHERE name = 'intro';
