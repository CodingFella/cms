-- Cards without a box have one style, "framed", instead of "plain" and "unframed".
-- Unframed photos were shown whole. Now all are wide, which would cut off faces, so
-- where all photos are square they stay so.
-- Revisions too: they are what visitors get.

UPDATE entries
SET fields = json_set(fields, '$.photoShape', 'square')
WHERE content_type_id IN (SELECT id FROM content_types WHERE name = 'cards')
  AND fields ->> 'style' = 'unframed'
  AND (
    SELECT count(*) > 0 AND count(*) = sum(coalesce(media.width = media.height, 0))
    FROM json_each(entries.fields, '$.items') item
    LEFT JOIN media ON media.id = item.value ->> 'image'
    WHERE coalesce(item.value ->> 'image', '') <> ''
  );

UPDATE entries
SET fields = json_set(fields, '$.style', 'framed')
WHERE content_type_id IN (SELECT id FROM content_types WHERE name = 'cards')
  AND fields ->> 'style' IN ('plain', 'unframed');

UPDATE revisions
SET fields = json_set(fields, '$.photoShape', 'square')
WHERE entry_id IN (SELECT id FROM entries WHERE content_type_id IN (SELECT id FROM content_types WHERE name = 'cards'))
  AND fields ->> 'style' = 'unframed'
  AND (
    SELECT count(*) > 0 AND count(*) = sum(coalesce(media.width = media.height, 0))
    FROM json_each(revisions.fields, '$.items') item
    LEFT JOIN media ON media.id = item.value ->> 'image'
    WHERE coalesce(item.value ->> 'image', '') <> ''
  );

UPDATE revisions
SET fields = json_set(fields, '$.style', 'framed')
WHERE entry_id IN (SELECT id FROM entries WHERE content_type_id IN (SELECT id FROM content_types WHERE name = 'cards'))
  AND fields ->> 'style' IN ('plain', 'unframed');
