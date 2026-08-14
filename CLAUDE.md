# CLAUDE.md

Guidance for AI agents working in this repo. Read this first. For the full
rationale behind decisions, see `DECISIONS.md`; this file is the operational
summary plus the sharp edges.

## What this is

**Biscuit** — an AI-first headless CMS. Editors log in, navigate a page tree,
build pages from reusable blocks in a grid, and approve them for publishing.
Content is rendered server-side to HTML; the editor is a separate React SPA.

The distinguishing idea: every content type has an `AGENTS.md` describing how AI
should generate its content.

## Repo layout

```
server/          Express backend, rendering pipeline, SQLite (better-sqlite3)
  src/
    db/          connection, migrations
    models/      entries, users, sessions, pages (data access)
    pipeline/    composition, page, driver, renderer, context, helpers
    types/       content type registry + loader
    api/         editor, auth, public, preview routes
    middleware/  auth
    cli/         create-admin
    seed.js
content-types/   one folder per type: schema.json, driver.js, template.hbs, AGENTS.md
                 (some also have component.js for client-side Lit behavior)
assets/css/      public-site CSS (served statically; NOT the editor's styles)
editor/          React + Vite editor SPA
  src/
    contexts/    AuthContext
    hooks/       all stateful logic lives here
    pages/       route-level components (PageEditor, LayoutEditor, *Section)
    components/  presentational: page-tree/, blocks/, fields/, etc.
    utils/       status.js
adr/             architecture decision records
```

## Running it

Two terminals — backend and editor run separately in dev:

```bash
# Backend (Express on :3000)
cd server && npm run dev

# Editor (Vite on :5173, proxies /auth /editor /preview /api /assets → :3000)
cd editor && npm run dev
```

First-run / after a reset:

```bash
node server/src/seed.js               # resets DB, seeds sample content
node server/src/cli/create-admin.js   # creates the first admin (prompts)
```

Public pages render at `http://localhost:3000{path}` (Express, not Vite).
Draft preview is `http://localhost:3000/preview/page/:id`.

## Conventions

- **JavaScript, not TypeScript.** JSDoc for types. Don't convert to TS.
- **Hooks own logic; components are presentational.** State and side effects live
  in `hooks/`; components take props and render. Follow this when adding features.
- **One field-control interface:** every field control takes
  `{ name, schema, value, onChange, error }`. `FieldRenderer` dispatches on
  `schema.type`. Add a new field type by writing a control with this interface
  and adding one `case`.
- **Pages and blocks share `EntryCard`** for editing. Don't fork it.
- **Entry labels are derived, not stored.** Only documents (`page`, `layout`)
  have a real title/name field — it's content: it seeds the slug, the URL, the
  page tree, and `<title>`. Blocks store NO internal label field; their schema
  points `display.title` at the field(s) that already identify them
  (`["headline"]`, `["items.0.heading"]`, `["body"]`) and
  `utils/displayTitle.js` reads the label back out. It takes a fallback chain,
  walks dotted/indexed paths, unwraps `heading` objects (`{level, text}`), and
  strips richText HTML. Consequence: a block card's header is **read-only** —
  you rename a block by editing its real content in the card body. Only add a
  stored `label` field to a type with no human-readable content at all
  (`container`, `column`).
- **Resolve a known entry's schema by `content_type_id`** (`byId[…]`); find types
  by role via `entryType`; use `byName` only for user-picked types (block picker).
  Don't hardcode type-name strings in logic.
- **References store entry IDs**, never names/slugs/paths. URLs use IDs too.
- **The page slugged `home` serves the site root `/`** (`api/public.js`). There is
  no separate "homepage" flag or config — it's a slug convention.
- **Role gates live in `api/editor.js`**: create/update need contributor+,
  approve/delete need editor+. `APPROVER_ROLES` in `CompositionEditor.jsx`
  mirrors the server gate — if you change one, change both.
- **richText is sanitized on save** (`server/src/sanitize.js`, allowlist from the
  schema's `allowedTags`), unconditionally in `createEntry`/`updateEntry` —
  unlike validation, drafts can NOT skip it. Templates may `{{{...}}}` richText
  only because of this; never render a richText value that didn't go through save.
- **`@/…` import alias** maps to `editor/src/…` and needs BOTH `jsconfig.json`
  and the `resolve.alias` in `vite.config.js`.

## Gotchas (these have bitten us)

- **Tailwind class names must be complete strings in source.** Never build them
  dynamically (`` `bg-${x}` `` or `.replace('text-','bg-')`). `utils/status.js`
  returns full `text-…` and `bg-…` strings on purpose.
- **Memoize derived maps in hooks.** `useContentTypes` wraps `byId`/`byName` in
  `useMemo`. An unmemoized object identity each render makes dependent effects
  loop (the "flickering" bug).
- **URL-restore effects run once, gated by a `useRef`.** Effects that sync state
  from the URL on load (e.g. restoring Miller-column selection) must not re-fire
  on click-driven navigation, or they fight the click handlers.
- **`api` from `useApi` is stable — put it in effect deps.** It's a `useCallback`
  over `[navigate, logout]`, and `AuthProvider` memoizes `logout` and the context
  value precisely to keep it that way. If you make `login`/`logout`/`value`
  unstable there, every `api` consumer re-runs its effects each render. (The old
  `apiRef` workaround is gone; don't reintroduce it.)
- **`AuthProvider` (component) and `AuthContext`/`useAuth` live in separate
  files.** A module exporting both a component and other values breaks React
  Fast Refresh. Import `useAuth` from `@/contexts/AuthContext`, the provider from
  `@/contexts/AuthProvider`.
- **Re-syncing state from a prop goes in render, not an effect.** Compare against
  a `useState`-held copy of the prop and `setState` during render (see
  `EntryCard`, `EntryHeader`, `useEntry`). An effect renders the stale value once
  first, and trips `react-hooks/set-state-in-effect`.
- **Public lookups gate on `approved_revision_id`, never on `status`.**
  `getEntryByPath` and `listEntries(..., { published: true })` do this. Saving an
  edit resets `status` to `pending`, so a status gate takes a live page offline
  the instant someone edits it — that's the "Modified" state, and it must keep
  rendering its approved revision (ADR 001).
- **`useCompositionBlocks` only guarantees `blocks` when `loading` is false.**
  `blocks` mirrors the composition one-for-one (callers pair it with rows by
  index), so an unfetched block is present with `entry: undefined` and a failed
  one with `entry: null`. The canvases gate on `loading`, but `CompositionEditor`
  computes its approval state before that gate — so `getDisplayStatus` /
  `needsApproval` are null-safe by design ('?' / false). Never dereference
  `block.entry` bare; that blank-screened the whole editor twice.
- **The editor has tests now** (`cd editor && npm test`): jsdom + Testing
  Library. `pages/__tests__/CompositionEditor.test.jsx` is the smoke test for
  opening a page — it drives the real hook chain against a fake `api` and is the
  cheapest way to catch a crash on that screen. Drag *behaviour* still isn't
  testable here (no layout engine); `src/test-setup.js` only stubs enough
  browser API for @dnd-kit to import.
- **Blocks need `parent_id` for cascades.** A block in a page/layout composition
  must also have `parent_id` set to its owner. Approve- and delete-cascades find
  children by `parent_id`, NOT by walking the composition. Set it at creation
  (the editor passes `parentId` to the create route).
- **Validation recurses into `list` items and `object` sub-fields.** `list`
  enforces `minItems`/`maxItems` and validates each item against `of`; nested
  errors are keyed by dotted path (`items.1.heading`), matching the path syntax
  `display.title` uses. Field controls key off flat names, so nested errors have
  no control to attach to yet.
- **`createEntry` validates by default; pass `validate: false` for editor drafts.**
  Empty blocks are created unvalidated and filled in later; validation gates at
  submit/approve.
- **The layout slot is `slotPosition` on the schema's `composition` field**, not a
  marker row in the data. Composition rows are uniformly `{ row: [...] }`. Both
  the renderer (`pipeline/page.js`) and the editor (`usePageLayout`) slice the
  composition by this index.
- **`slug: { source: … }` is only read for pages and layouts.** `createEntry`
  gates on `needsSlug` (`entryType === 'page' || 'layout'`); blocks always get
  `slug: NULL`. A `slug` key on a block schema is dead config — don't add one.
- **`bcrypt.hashSync` is synchronous on purpose** (better-sqlite3 is sync). Don't
  "fix" it to async.
- **Native module ABI:** if the server throws `NODE_MODULE_VERSION` mismatch,
  Node was switched after install. Run `npm rebuild better-sqlite3` (or reinstall).
- **Stale dev server on :3000.** `npm run dev` uses `node --watch`, which spawns
  a child `node src/index.js`. `pkill -f "node --watch"` kills only the parent —
  the child keeps serving OLD code. Symptom: your change "doesn't work" or a new
  boot logs `Completed running` and exits (EADDRINUSE). Fix:
  `lsof -nP -iTCP:3000 -sTCP:LISTEN` and kill that PID, or
  `pkill -f "src/index.js"` (matches the child too).
- **Deleting `cms.db` without its `-wal`/`-shm` sidecars** makes the next boot
  fail with `SQLITE_IOERR_SHORT_READ` (fresh DB + stale WAL). `seed.js` removes
  all three; do the same anywhere else that resets the DB by file deletion.
- **Public-site CSS lives in `assets/css/`** and is served by Express; the
  editor's Tailwind styles are separate under `editor/`. Don't conflate them.
  In dev, `/assets` must be in the Vite proxy for preview CSS to load.

## Status model

`getDisplayStatus(entry)` → one of:
- **P** Published — approved AND `approved_revision_id === latest_revision_id`
- **M** Modified — a live approved revision exists but newer edits are pending
  (keys off `approved_revision_id`, since saving sets status back to `pending`)
- **U** Unpublished — never approved
- **D** Deleted — `deleted_at` set

Approval is **page-wide**: `approveEntry(pageId)` cascades to pending child
blocks. (It does NOT yet cascade for layouts — extend it if needed; layout blocks
are already parented to the layout.)

## Editing model

- Editing a block's fields saves just that block (`PUT /editor/entries/block/:id`).
- Changing composition or a page's own fields saves the page.
- The live site renders **approved** revisions (`getApprovedFields`); preview
  renders drafts. This is ADR 001 (approved-revision rendering) — don't gate
  rendering on `status` alone.

## Layout editor drag-and-drop (dnd-kit v0.5)

`LayoutCanvas` reorders blocks with the **experimental `@dnd-kit` v0.5** packages
(`@dnd-kit/react`, `/dom`, `/collision`, `/react/sortable`) — a different API from
the classic v6 most docs describe. Sharp edges we hit:

- **An empty `<DragOverlay>` still registers as the feedback element**, so you drag
  an invisible box while the source just reflows in place. Populate it with a ghost.
  When the overlay has content, dnd-kit sizes it to the source's measured
  dimensions via `--dnd-width`/`--dnd-height` — override with inline `height:'auto'`
  for a compact ghost regardless of how tall the source is.
- **With an overlay set, dnd-kit makes NO placeholder and leaves the source element
  in the list** (Feedback plugin: `placeholder = feedback !== 'move' && !overlay ? …
  : null`). Style the source yourself off `isDragging`.
- **We deliberately disable `OptimisticSortingPlugin`** (filtered per-sortable via the
  `plugins: (defaults) => …` fn). That turns off the sliding reshuffle: the picked-up
  block stays pinned as an "original spot" marker and a blue drop line (driven by
  `onDragOver` → `overIndex` state) shows the target. The drop order is computed by
  us — `arrayMove(items, fromIndex, overIndex)`, then rebuild `composition` +
  `slotPosition` — NOT read back from the plugin's mutated index.
- **Set `dropAnimation={null}`** on the overlay; with the source pinned at origin the
  default drop animation flies the ghost back to the origin, not the landing spot.
- **"Rearrange mode" collapses every block to its header** via the grid-rows
  `[1fr]→[0fr]` trick (animates without measuring height). `dragActive` (any drag in
  progress) is threaded through the `drag` prop object alongside `isDragging`.
- The sortable list is blocks **plus a slot sentinel** (`__slot__`); reorders rebuild
  both `composition` and `slotPosition` from the moved array.
- **No browser automation in this env** — drag *feel* can't be verified here, so the
  reorder/edge math carries a DEV `console.assert` self-check in `LayoutCanvas`.

## Don't "fix" these (intentional)

- Synchronous bcrypt (above).
- Plain table names (`users`, `sessions`) — parameterized queries are the
  defense, not obscurity.
- `slotPosition` in schema rather than a `{ slot: true }` data row (we tried the
  marker row; it forced special-casing everywhere — see DECISIONS.md).
- JSON composition as the serialization format (no XML/DSL intermediary).

## Deferred (not bugs, out of scope for now)

Rich text editor (Tiptap — `richText` uses a textarea), real-time multi-user sync
(manual refresh for now), tree-scoped permissions, API tokens, password reset,
media upload UI, revision-history UI, user-management UI (CLI for now),
AI generation (Phase 4).
(Pages AND layouts both have drag-and-drop reorder now — see the dnd-kit section.)