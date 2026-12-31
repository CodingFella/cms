-- Lists of stories and people with photos beside the text have the style "beside", also
-- the large portraits, which are now a size of the photo. Those and the stories always
-- had one column, whatever their field said.
-- Revisions too: they are what visitors get.

UPDATE entries
SET fields = json_set(fields, '$.style', 'beside', '$.photoSize', 'large', '$.columns', '1')
WHERE content_type_id IN (SELECT id FROM content_types WHERE name IN ('people-list'))
  AND fields ->> 'style' = 'large';

UPDATE entries
SET fields = json_set(fields, '$.columns', '1')
WHERE content_type_id IN (SELECT id FROM content_types WHERE name IN ('story-list'))
  AND fields ->> 'style' = 'list';

UPDATE entries
SET fields = json_set(fields, '$.style', 'beside', '$.photoSize', 'small')
WHERE content_type_id IN (SELECT id FROM content_types WHERE name IN ('story-list', 'people-list'))
  AND fields ->> 'style' = 'list';

UPDATE revisions
SET fields = json_set(fields, '$.style', 'beside', '$.photoSize', 'large', '$.columns', '1')
WHERE entry_id IN (
  SELECT e.id FROM entries e JOIN content_types t ON t.id = e.content_type_id
  WHERE t.name IN ('people-list')
)
  AND fields ->> 'style' = 'large';

UPDATE revisions
SET fields = json_set(fields, '$.columns', '1')
WHERE entry_id IN (
  SELECT e.id FROM entries e JOIN content_types t ON t.id = e.content_type_id
  WHERE t.name IN ('story-list')
)
  AND fields ->> 'style' = 'list';

UPDATE revisions
SET fields = json_set(fields, '$.style', 'beside', '$.photoSize', 'small')
WHERE entry_id IN (
  SELECT e.id FROM entries e JOIN content_types t ON t.id = e.content_type_id
  WHERE t.name IN ('story-list', 'people-list')
)
  AND fields ->> 'style' = 'list';
