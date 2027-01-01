-- People have their class year in a field of its own, and lists can go by it.

ALTER TABLE record_index ADD COLUMN class_year INTEGER;

-- A list of people says what it shows about each of them. Until now the style decided
-- about contact details, and only the summary had a switch.
-- Revisions too: they are what visitors get.

UPDATE entries
SET fields = json_remove(json_set(fields, '$.show', json(
  '["nameDetails","classYear","jobTitle","department"'
  || CASE WHEN fields ->> 'style' IN ('beside', 'round') THEN ',"email","phone"' ELSE '' END
  || CASE WHEN fields ->> 'showSummary' THEN ',"text"' ELSE '' END
  || ']')), '$.showSummary')
WHERE content_type_id = (SELECT id FROM content_types WHERE name = 'people-list');

UPDATE revisions
SET fields = json_remove(json_set(fields, '$.show', json(
  '["nameDetails","classYear","jobTitle","department"'
  || CASE WHEN fields ->> 'style' IN ('beside', 'round') THEN ',"email","phone"' ELSE '' END
  || CASE WHEN fields ->> 'showSummary' THEN ',"text"' ELSE '' END
  || ']')), '$.showSummary')
WHERE entry_id IN (
  SELECT e.id FROM entries e JOIN content_types t ON t.id = e.content_type_id
  WHERE t.name = 'people-list'
);
