-- "Cards" of stories and people are called "boxed", as in the Cards block, and say how
-- many are next to each other: four, as many as there was room for. A list of people in
-- another style without columns had one.
-- Revisions too: they are what visitors get.

UPDATE entries
SET fields = json_set(fields, '$.style', 'boxed', '$.columns', '4')
WHERE content_type_id IN (SELECT id FROM content_types WHERE name IN ('story-list', 'people-list'))
  AND coalesce(nullif(fields ->> 'style', ''), 'cards') = 'cards';

UPDATE entries
SET fields = json_set(fields, '$.columns', '1')
WHERE content_type_id IN (SELECT id FROM content_types WHERE name IN ('people-list'))
  AND coalesce(fields ->> 'columns', '') = '';

UPDATE revisions
SET fields = json_set(fields, '$.style', 'boxed', '$.columns', '4')
WHERE entry_id IN (
  SELECT e.id FROM entries e JOIN content_types t ON t.id = e.content_type_id
  WHERE t.name IN ('story-list', 'people-list')
)
  AND coalesce(nullif(fields ->> 'style', ''), 'cards') = 'cards';

UPDATE revisions
SET fields = json_set(fields, '$.columns', '1')
WHERE entry_id IN (
  SELECT e.id FROM entries e JOIN content_types t ON t.id = e.content_type_id
  WHERE t.name IN ('people-list')
)
  AND coalesce(fields ->> 'columns', '') = '';
