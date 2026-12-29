-- 0010-sidebar-types.sql
-- `hasSidebar` becomes `sidebarType`. A page with a sidebar of its own shows the
-- section menu with its blocks below, so it gets 'menu'. The others leave the
-- choice to their layout, which by default means the sidebar of the page above.
-- Every revision is changed too, because live pages render their approved one.
--
-- A page that shows the sidebar of the page above now adds its own blocks to it.
-- Blocks that were kept while the sidebar was off would become visible, so they
-- are taken off the page. The entries themselves stay.

UPDATE entries
SET fields = CASE
  WHEN json_extract(fields, '$.hasSidebar')
    THEN json_remove(json_set(fields, '$.sidebarType', 'menu'), '$.hasSidebar')
  ELSE json_remove(fields, '$.hasSidebar', '$.sidebar')
END
WHERE entry_type = 'page';

UPDATE revisions
SET fields = CASE
  WHEN json_extract(fields, '$.hasSidebar')
    THEN json_remove(json_set(fields, '$.sidebarType', 'menu'), '$.hasSidebar')
  ELSE json_remove(fields, '$.hasSidebar', '$.sidebar')
END
WHERE entry_id IN (SELECT id FROM entries WHERE entry_type = 'page');
