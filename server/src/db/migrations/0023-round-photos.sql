-- Round photos are a style of cards too now, so people have the name "round" for it as well. Lists of only links go by their columns: names took as many as
-- fit until now, and stories one.
-- Revisions too: they are what visitors get.

UPDATE entries
SET fields = json_set(fields, '$.style', 'round')
WHERE content_type_id = (SELECT id FROM content_types WHERE name = 'people-list')
  AND fields ->> 'style' = 'portraits';

UPDATE entries
SET fields = json_set(fields, '$.columns', '4')
WHERE content_type_id = (SELECT id FROM content_types WHERE name = 'people-list')
  AND fields ->> 'style' = 'links';

UPDATE entries
SET fields = json_set(fields, '$.columns', '1')
WHERE content_type_id = (SELECT id FROM content_types WHERE name = 'story-list')
  AND fields ->> 'style' = 'links';

UPDATE revisions
SET fields = json_set(fields, '$.style', 'round')
WHERE entry_id IN (
  SELECT e.id FROM entries e JOIN content_types t ON t.id = e.content_type_id
  WHERE t.name = 'people-list'
)
  AND fields ->> 'style' = 'portraits';

UPDATE revisions
SET fields = json_set(fields, '$.columns', '4')
WHERE entry_id IN (
  SELECT e.id FROM entries e JOIN content_types t ON t.id = e.content_type_id
  WHERE t.name = 'people-list'
)
  AND fields ->> 'style' = 'links';

UPDATE revisions
SET fields = json_set(fields, '$.columns', '1')
WHERE entry_id IN (
  SELECT e.id FROM entries e JOIN content_types t ON t.id = e.content_type_id
  WHERE t.name = 'story-list'
)
  AND fields ->> 'style' = 'links';
