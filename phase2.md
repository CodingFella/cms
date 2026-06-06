# Phase 2 Implementation Plan

**Goal:** Pages, Layouts, Grid Composition, and Public URL Routing. A visitor hits a URL → the system finds the page → resolves its layout → renders blocks in a 12-column grid → returns a full HTML document.

**Done when:** You can create a Layout with a header and footer, create a Page with hero and accordion blocks in a grid, approve everything, and visit the page's URL in a browser to see a fully rendered HTML document with the layout wrapping the page's block content.

---

## Step 1: Page content type

Create the four required files for the page content type.

**Files to create:**
- `content-types/page/schema.json`
- `content-types/page/driver.js`
- `content-types/page/template.hbs`
- `content-types/page/AGENTS.md`

**`schema.json`** (from 03-content-types.md — Pages section):
```json
{
  "name": "page",
  "label": "Page",
  "entryType": "page",
  "description": "A URL-bearing page on the site.",
  "slug": { "source": "title", "editable": true },
  "display": {
    "title": "title",
    "list": ["title", "path", "status"]
  },
  "fields": {
    "title": {
      "type": "text",
      "label": "Title",
      "required": true
    },
    "parent": {
      "type": "reference",
      "to": "page",
      "label": "Parent page"
    },
    "layout": {
      "type": "reference",
      "to": "layout",
      "label": "Layout"
    },
    "body": {
      "type": "composition",
      "label": "Page body",
      "allowedTypes": ["hero", "rich-text-section", "accordion", "container"]
    }
  }
}
```

**`driver.js`:**
```javascript
export default function driver(entry, context) {
  return {
    ...entry,
    canonicalUrl: `${context.siteConfig.site.baseUrl}${context.meta.path || '/'}`
  };
}
```

**`template.hbs`** — a page's template is NOT the full HTML document (the Layout does that). The page template renders only its body composition. For most pages, this is simply:
```handlebars
{{{renderComposition "body"}}}
```

**`AGENTS.md`:**
```markdown
# Page

## Purpose
A URL-bearing page on the site. Pages compose blocks in a 12-column grid.

## Voice
Match the site-wide voice from the project AGENTS.md.
```

**Verify:** Type Loader loads the page content type on startup. `getType('page')` returns the type definition with `entryType: 'page'`.

---

## Step 2: Layout content type

Create the four files for the layout content type.

**Files to create:**
- `content-types/layout/schema.json`
- `content-types/layout/driver.js`
- `content-types/layout/template.hbs`
- `content-types/layout/AGENTS.md`

**`schema.json`** (from 03-content-types.md — Layouts section):
```json
{
  "name": "layout",
  "label": "Layout",
  "entryType": "layout",
  "description": "Page shell with header, footer, and a slot for page content.",
  "slug": { "source": "name", "editable": true },
  "display": {
    "title": "name",
    "list": ["name", "isDefault"]
  },
  "fields": {
    "name": {
      "type": "text",
      "label": "Layout name",
      "required": true
    },
    "isDefault": {
      "type": "boolean",
      "label": "Default layout",
      "default": false
    },
    "composition": {
      "type": "composition",
      "label": "Layout sections",
      "allowedTypes": ["hero", "rich-text-section", "accordion"],
      "slotPosition": 1
    }
  }
}
```

`slotPosition: 1` means the page body is inserted after the first block in the layout's composition (e.g., after a header block, before a footer block).

**`driver.js`:**
```javascript
export default function driver(entry, context) {
  return { ...entry };
}
```

**`template.hbs`** — the Layout template produces the **full HTML document** (from 07-rendering.md):
```handlebars
<!DOCTYPE html>
<html lang="{{@page.locale}}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{{@page.title}} — {{@site.site.name}}</title>
  <link rel="stylesheet" href="/assets/css/main.css">
</head>
<body>
  {{{body}}}
  {{{componentScripts}}}
</body>
</html>
```

**`AGENTS.md`:**
```markdown
# Layout

## Purpose
Defines the page shell. Header, footer, navigation — the structure that wraps every page's content.
```

**Verify:** Type Loader loads the layout content type. `getType('layout')` returns the type definition with `entryType: 'layout'`.

---

## Step 3: Path materialization

When a page entry is created or updated, compute its URL path from the parent chain and store it in the `path` column.

**File to create:**
- `server/src/models/pages.js`

**Exports:**
- `computePath(pageEntry)` → returns the materialized path string

**Logic** (from 07-rendering.md and 08-storage.md):

```javascript
export function computePath(pageEntry) {
  const slugs = [];
  let current = pageEntry;

  while (current) {
    if (current.slug) slugs.unshift(current.slug);
    current = current.parent_id ? getEntry(current.parent_id) : null;
  }

  return '/' + slugs.join('/');
}
```

Examples:
```
Page "About" (parent=null, slug="about")     → /about
Page "Team"  (parent=About,  slug="team")    → /about/team
Page "Home"  (parent=null, slug="")          → /
```

**Integrate with CRUD:**
- In `createEntry`: if `entry_type === 'page'`, call `computePath` and write the result to the `path` column.
- In `updateEntry`: if the page's slug or parent changed, recompute the path. Also recompute paths of all descendant pages (any page whose `parent_id` chain includes this page).

**Descendant path update** — when a page moves, all pages underneath it have stale paths:
```javascript
export function recomputeDescendantPaths(pageId) {
  const children = all(
    "SELECT * FROM entries WHERE parent_id = ? AND entry_type = 'page' AND deleted_at IS NULL",
    [pageId]
  );
  for (const child of children) {
    const parsed = getEntry(child.id);
    const newPath = computePath(parsed);
    run('UPDATE entries SET path = ? WHERE id = ?', [newPath, child.id]);
    recomputeDescendantPaths(child.id); // recurse
  }
}
```

**Verify:** Create pages: "About" (parent=null) and "Team" (parent=About). Check that About has `path: '/about'` and Team has `path: '/about/team'`. Move Team to a different parent and verify the path updates.

---

## Step 4: Reference field handling

Pages have `parent` and `layout` fields that are references to other entries. When creating or updating a page, these reference values (entry IDs) need to be written to the `parent_id` and `layout_id` columns on the entries table.

**Update `createEntry` and `updateEntry`:**

When the content type schema has reference fields named `parent` or `layout`, extract them from `fields` and write them to the corresponding columns:

```javascript
// In createEntry, after building the entry:
if (entryType === 'page') {
  const parentId = fields.parent || null;
  const layoutId = fields.layout || null;
  // Include parent_id and layout_id in the INSERT
}
```

**Key detail:** `fields.parent` stores the referenced entry's ID as a string (from 08-storage.md: reference fields section). The value in `fields.parent` is the same ID that goes into `parent_id`. This denormalization exists because `parent_id` is indexed for tree queries, while `fields` is a JSON blob.

**Verify:** Create a page with `fields: { title: 'Team', parent: '<about_page_id>' }`. Check that `parent_id` equals the About page's ID and `path` is `/about/team`.

---

## Step 5: Composition renderer

The core of Phase 2. Given a composition grid, load each block, run it through the pipeline, and produce HTML wrapped in a 12-column grid.

**File to create:**
- `server/src/pipeline/composition.js`

**Exports:**
- `renderCompositionGrid(compositionData, context)` → returns HTML string

**Input** (from 08-storage.md — composition fields):
```json
[
  { "row": [{ "blockId": "blk_abc", "span": 12 }] },
  { "row": [{ "blockId": "blk_def", "span": 6 }, { "blockId": "blk_ghi", "span": 6 }] }
]
```

**Processing:**

For each row in the composition:
1. For each cell in the row:
   a. Load the block entry from DB via `getEntry(cell.blockId)`.
   b. Look up the block's content type from the registry via `getTypeById(block.content_type_id)`.
   c. Run the block through `runDriver(typeName, blockEntry)`.
   d. Run the enriched data through `renderBlock(typeName, enrichedData)`.
   e. Wrap the HTML in a grid column: `<div class="col-span-${cell.span}">...</div>`.
2. Wrap the row's cells in a grid row: `<div class="grid grid-cols-12 gap-6">...</div>`.
3. Concatenate all rows.

**Output:**
```html
<div class="grid grid-cols-12 gap-6">
  <div class="col-span-12">[rendered hero]</div>
</div>
<div class="grid grid-cols-12 gap-6">
  <div class="col-span-6">[rendered gallery]</div>
  <div class="col-span-6">[rendered description]</div>
</div>
```

**Container recursion** (from 07-rendering.md): if a block is a container (its content type has `composition` fields), the container's template uses `{{{renderComposition "fieldName"}}}` which calls `renderCompositionGrid` recursively. This is handled by the Handlebars helper in Step 6.

**Verify:** Create two hero block entries. Build a composition grid referencing them. Call `renderCompositionGrid(grid, context)` and verify the output contains both blocks wrapped in grid divs.

---

## Step 6: `renderComposition` Handlebars helper

Register a Handlebars helper so container templates can recursively render their composition fields.

**Where:** registered during the boot sequence (Step 10 of Phase 1, now extended).

**From 07-rendering.md:**
```handlebars
{{!-- Used in container templates like sidebar-layout --}}
<div class="grid grid-cols-[280px_1fr] gap-8">
  <aside>{{{renderComposition "sidebar"}}}</aside>
  <main>{{{renderComposition "main"}}}</main>
</div>
```

**Implementation:**

The helper needs access to the current block's fields and the rendering context. Register it as a Handlebars helper that receives the field name, looks up the composition data from the current block's fields, and calls `renderCompositionGrid`:

```javascript
Handlebars.registerHelper('renderComposition', function(fieldName, options) {
  const compositionData = this[fieldName]; // the block's field value
  if (!compositionData || !Array.isArray(compositionData)) return '';
  return new Handlebars.SafeString(
    renderCompositionGrid(compositionData, options.data.root._context)
  );
});
```

The `_context` is passed into the template data by the renderer so the helper has access to `siteConfig`, `locale`, etc.

**Verify:** Create a container block with two composition fields, each containing blocks. Render it and verify the output contains the inner blocks' HTML.

TODO: verify this works for a sidebar-layout layout, with 2 places for rendercomposition

---

## Step 7: Layout resolution

Given a page, determine which layout to use.

**File to create or extend:**
- Add to `server/src/pipeline/layout.js` or `server/src/models/pages.js`

**Exports:**
- `resolveLayout(pageEntry)` → returns the layout entry, or null

**Logic** (from 03-content-types.md — Layout resolution at render time):

```javascript
export function resolveLayout(pageEntry) {
  // 1. Explicit layout on the page
  if (pageEntry.layout_id) {
    return getEntry(pageEntry.layout_id);
  }

  // 2. Walk up the parent chain
  let current = pageEntry;
  while (current.parent_id) {
    current = getEntry(current.parent_id);
    if (current.layout_id) {
      return getEntry(current.layout_id);
    }
  }

  // 3. Fall back to the default layout
  const defaultLayout = get(
    "SELECT e.* FROM entries e JOIN content_types ct ON e.content_type_id = ct.id WHERE ct.name = 'layout' AND e.entry_type = 'layout' AND e.deleted_at IS NULL AND json_extract(e.fields, '$.isDefault') = true"
  );
  if (defaultLayout) {
    const parsed = getEntry(defaultLayout.id);
    return parsed;
  }

  // 4. No layout
  return null;
}
```

**Verify:** Create a layout entry with `isDefault: true`. Create a page with no explicit layout. `resolveLayout(page)` should return the default layout. Create a child page and verify it inherits the same layout. Set an explicit layout on the child and verify it uses that instead.

---

## Step 8: Page renderer

Combine composition rendering and layout resolution into a full page render.

**File to create:**
- `server/src/pipeline/page.js`

**Exports:**
- `renderPage(pageEntry, siteConfig)` → returns full HTML document string

**Rendering order** (from 07-rendering.md):

1. **Resolve the Layout** — call `resolveLayout(pageEntry)`.
2. **Render body blocks** — get the page's `body` composition from `fields.body`. Call `renderCompositionGrid(fields.body, context)` to produce body HTML.
3. **Render Layout composition with slot insertion:**
   a. Get the layout's composition field.
   b. Read `slotPosition` from the layout's schema.
   c. Split the layout's composition blocks into before-slot and after-slot.
   d. Render the before-slot blocks → body HTML (from step 2) → after-slot blocks.
   e. Concatenate everything into assembled HTML.
4. **Wrap in layout template** — call the layout's compiled template with:
   - `{{{body}}}` = the assembled HTML from step 3
   - `@site` = siteConfig
   - `@page` = `{ title: page.title, slug: page.slug, path: page.path, locale: 'en' }`
   - `{{{componentScripts}}}` = empty string for now (Web Components are Phase 5)

**If no layout is resolved:** skip steps 3-4 and wrap the body HTML in a minimal HTML shell (similar to `wrapPreview` but without the preview banner).

**Verify:** Create a layout with a header block (at position 0), slotPosition 1, and a footer block (at position 2). Create a page with a hero block. Render the page. The output should be: `<html>...<header>...[hero body]...<footer>...</html>`.

---

## Step 9: Context loaders

Add `loadEntry` and `loadEntries` to the context object so drivers can reference other entries.

**Update:** `server/src/pipeline/context.js`

**From phase-1-plan.md (deferred to Phase 2):**

```javascript
export function buildContext(entry, siteConfig) {
  return {
    meta: {
      id: entry.id,
      slug: entry.slug,
      status: entry.status,
      entryType: entry.entry_type,
      path: entry.path,
      createdAt: entry.created_at,
      updatedAt: entry.updated_at,
    },
    siteConfig,
    locale: 'en',
    mode: 'live',

    loadEntry(type, idOrSlug) {
      const typeInfo = getType(type);
      if (!typeInfo) return null;
      // Try by ID first, then by slug (for pages)
      let entry = getEntry(idOrSlug);
      if (!entry && typeInfo.entryType === 'page') {
        entry = get(
          "SELECT * FROM entries WHERE content_type_id = ? AND slug = ? AND deleted_at IS NULL",
          [typeInfo.id, idOrSlug]
        );
        if (entry) entry = getEntry(entry.id);
      }
      if (!entry) return null;
      return runDriver(type, entry);
    },

    loadEntries(type, { status = 'approved', limit = 50, offset = 0 } = {}) {
      const entries = listEntries(type, { status, limit, offset });
      return entries.map(e => runDriver(type, e));
    }
  };
}
```

**Key detail:** `loadEntry` runs the target type's driver — the caller gets enriched data, not raw fields. This is the recursive composition from the spec (02-architecture.md).

**Verify:** Create a block whose driver calls `context.loadEntries('hero', { limit: 5 })`. Render it and verify the driver receives the enriched hero entries.

---

## Step 10: Public URL routing

Add routes for visitors to access rendered pages.

**File to create:**
- `server/src/api/public.js`

**Routes** (from 06-api.md and 07-rendering.md):

`GET /*` — catch-all route for page URLs:
```javascript
router.get('/*', async (req, res) => {
const path = '/' + req.params[0];
// Handle trailing slashes, normalize
const page = get(
    "SELECT * FROM entries WHERE path = ? AND entry_type = 'page' AND status = 'approved' AND deleted_at IS NULL",
    [path]
);
if (!page) return res.status(404).send('Page not found');

const parsed = getEntry(page.id);
const html = renderPage(parsed, siteConfig);
res.type('html').send(html);
});
```

`GET /api/pages` — list all approved pages as JSON:
```javascript
router.get('/api/pages', (req, res) => {
  const pages = all(
    "SELECT * FROM entries WHERE entry_type = 'page' AND status = 'approved' AND deleted_at IS NULL ORDER BY path"
  );
  // Parse fields for each
  res.json({ data: pages.map(p => getEntry(p.id)) });
});
```

`GET /api/pages/*` — get one page by path as JSON:
```javascript
router.get('/api/pages/*', (req, res) => {
  const path = '/' + req.params[0];
  const page = get(
    "SELECT * FROM entries WHERE path = ? AND entry_type = 'page' AND status = 'approved' AND deleted_at IS NULL",
    [path]
  );
  if (!page) return res.status(404).json({ error: 'Not found' });
  // Run through driver
  res.json({ data: getEntry(page.id) });
});
```

**Important:** mount public routes AFTER editor and preview routes so they don't capture `/editor/...` and `/preview/...` paths.

**Verify:** Create and approve a page. Visit its URL in a browser. See the full rendered HTML with layout.

---

## Step 11: Schema validation on write

Validate fields against the content type's schema before saving.

**File to create:**
- `server/src/validation.js`

**Exports:**
- `validateFields(schema, fields)` → returns `{ valid: boolean, errors: { fieldName: string }[] }`

**Rules to enforce (from 03-content-types.md field type reference):**
- `required: true` — field must be present and non-empty
- `type: 'text'` — value must be a string
- `type: 'number'` — value must be a number
- `type: 'boolean'` — value must be a boolean
- `maxLength` — string length check
- `min`, `max` — number range check
- `type: 'enum'` — value must be in the `values` array
- `type: 'reference'` — value must be a valid entry ID (or null if not required)
- `type: 'composition'` — value must be an array of rows with valid structure

**Integrate with CRUD:**
- Call `validateFields` at the start of `createEntry` and `updateEntry`.
- If invalid, throw a `ValidationError` with the field errors.
- The API route catches `ValidationError` and returns 422:
  ```json
  { "error": "Validation failed", "fields": { "title": "Required field is missing" } }
  ```

**Verify:** Try to create a page without `title` (which is `required: true`). Expect a 422 response with a field error.

---

## Step 12: Integration test

Verify the full page rendering flow end-to-end.

1. Start the server.
2. Create a layout entry: name "Main", isDefault true, composition with a header block (position 0), slotPosition 1, and a footer block (position 2).
3. Create the header and footer block entries.
4. Approve the layout and its blocks.
5. Create a page entry: title "About", no parent, no explicit layout, body with a hero block and an accordion block.
6. Create the hero and accordion block entries.
7. Approve the page and its blocks.
8. `GET /about` → full HTML with: layout template wrapping → header → hero → accordion → footer.
9. Create a child page: title "Team", parent = About page.
10. Approve it.
11. `GET /about/team` → rendered page.
12. `GET /api/pages` → JSON array containing both pages.

**Phase 2 is done when:**
- Page content type loaded on startup with `entryType: 'page'`
- Layout content type loaded with `entryType: 'layout'`
- Pages have auto-generated slugs and materialized paths
- Path updates cascade to descendants when a page moves
- Composition grids render blocks in a 12-column CSS grid
- Layout resolution follows the chain: explicit → parent → default → none
- Full page render: layout template wraps header → body blocks at slot → footer
- Container blocks render recursively via `renderComposition` helper
- Drivers can call `context.loadEntry` and `context.loadEntries`
- Public URLs route to rendered pages (`GET /about/team` → HTML)
- Public API returns pages as JSON (`GET /api/pages`)
- Schema validation rejects invalid fields with 422

---

## What's NOT in Phase 2

Deliberately deferred:

- **Auth / sessions / roles** — Phase 3
- **Editor UI (React SPA)** — Phase 3
- **AI integration** — Phase 4
- **Localization** — Phase 5
- **Tailwind pipeline** — Phase 5 (Phase 2 uses inline styles or a static CSS file)
- **Static build command** — Phase 5
- **Web Components / component.js** — Phase 5
- **Redirects on page move** — Phase 5
- **Media uploads** — Phase 3
- **perPage overrides on layout blocks** — Phase 3
- **Block mirroring (same block on multiple pages)** — Phase 5