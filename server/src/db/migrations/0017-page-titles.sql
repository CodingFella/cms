-- A page shows its title at the top, so the banners that only repeated it go:
-- those at the start of a page, without a photo, subhead or button.
-- Like removed blocks, they stay in the database. The home page has no title there.

UPDATE entries
SET fields = json_remove(fields, '$.body[0]')
WHERE content_type_id IN (SELECT id FROM content_types WHERE name = 'page')
  AND path <> '/home'
  AND json_array_length(fields, '$.body[0].row') = 1
  AND EXISTS (
    SELECT 1
    FROM entries hero
    WHERE hero.id = entries.fields ->> '$.body[0].row[0].blockId'
      AND hero.content_type_id IN (SELECT id FROM content_types WHERE name = 'hero')
      AND hero.fields ->> '$.headline.level' = 'h1'
      AND trim(hero.fields ->> '$.headline.text') = trim(entries.fields ->> '$.title')
      AND coalesce(hero.fields ->> 'image', '') || coalesce(hero.fields ->> 'subhead', '')
        || coalesce(hero.fields ->> 'buttonText', '') || coalesce(hero.fields ->> 'buttonUrl', '') = ''
  );

-- Revisions too, by what visitors get of the banner.
UPDATE revisions
SET fields = json_remove(fields, '$.body[0]')
WHERE entry_id IN (
    SELECT id FROM entries
    WHERE content_type_id IN (SELECT id FROM content_types WHERE name = 'page') AND path <> '/home'
  )
  AND json_array_length(fields, '$.body[0].row') = 1
  AND EXISTS (
    SELECT 1
    FROM entries hero
    JOIN revisions live ON live.id = hero.approved_revision_id
    WHERE hero.id = revisions.fields ->> '$.body[0].row[0].blockId'
      AND hero.content_type_id IN (SELECT id FROM content_types WHERE name = 'hero')
      AND live.fields ->> '$.headline.level' = 'h1'
      AND trim(live.fields ->> '$.headline.text') = trim(revisions.fields ->> '$.title')
      AND coalesce(live.fields ->> 'image', '') || coalesce(live.fields ->> 'subhead', '')
        || coalesce(live.fields ->> 'buttonText', '') || coalesce(live.fields ->> 'buttonUrl', '') = ''
  );
