-- An item of an accordion holds text with blocks in between (content.js), instead of
-- only the HTML of a text. Revisions too: they are what visitors get.

UPDATE entries
SET fields = json_set(fields, '$.items', (
  SELECT json_group_array(
    json(CASE
      WHEN json_type(item.value, '$.body') <> 'text' OR json_type(item.value, '$.body') IS NULL THEN item.value
      WHEN item.value ->> '$.body' = '' THEN json_set(item.value, '$.body', json('[]'))
      ELSE json_set(item.value, '$.body', json_array(json_object('text', item.value ->> '$.body')))
    END)
    ORDER BY item.key
  )
  FROM json_each(entries.fields, '$.items') item
))
WHERE content_type_id IN (SELECT id FROM content_types WHERE name = 'accordion')
  AND json_type(fields, '$.items') = 'array';

UPDATE revisions
SET fields = json_set(fields, '$.items', (
  SELECT json_group_array(
    json(CASE
      WHEN json_type(item.value, '$.body') <> 'text' OR json_type(item.value, '$.body') IS NULL THEN item.value
      WHEN item.value ->> '$.body' = '' THEN json_set(item.value, '$.body', json('[]'))
      ELSE json_set(item.value, '$.body', json_array(json_object('text', item.value ->> '$.body')))
    END)
    ORDER BY item.key
  )
  FROM json_each(revisions.fields, '$.items') item
))
WHERE entry_id IN (
    SELECT id FROM entries
    WHERE content_type_id IN (SELECT id FROM content_types WHERE name = 'accordion')
  )
  AND json_type(fields, '$.items') = 'array';
