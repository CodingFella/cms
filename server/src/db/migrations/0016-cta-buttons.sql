-- A call to action has a list of buttons, instead of the fields of one button.
-- Revisions too: they are what visitors get.

UPDATE entries
SET fields = json_remove(
  CASE
    WHEN coalesce(fields ->> 'buttonText', '') || coalesce(fields ->> 'buttonUrl', '') = '' THEN fields
    ELSE json_set(fields, '$.buttons', json_array(json_object(
      'label', coalesce(fields ->> 'buttonText', ''),
      'url', coalesce(fields ->> 'buttonUrl', '')
    )))
  END,
  '$.buttonText', '$.buttonUrl'
)
WHERE content_type_id IN (SELECT id FROM content_types WHERE name = 'cta-band');

UPDATE revisions
SET fields = json_remove(
  CASE
    WHEN coalesce(fields ->> 'buttonText', '') || coalesce(fields ->> 'buttonUrl', '') = '' THEN fields
    ELSE json_set(fields, '$.buttons', json_array(json_object(
      'label', coalesce(fields ->> 'buttonText', ''),
      'url', coalesce(fields ->> 'buttonUrl', '')
    )))
  END,
  '$.buttonText', '$.buttonUrl'
)
WHERE entry_id IN (
  SELECT id FROM entries
  WHERE content_type_id IN (SELECT id FROM content_types WHERE name = 'cta-band')
);
