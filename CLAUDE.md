# CLAUDE.md

Guidance for AI agents working in this repo. Read this first.
This file is the operational summary plus the sharp edges.

## What this is

**Biscuit** — an AI-first headless CMS. Editors log in, navigate a page tree,
build pages from reusable blocks in a grid, and approve them for publishing.
Content is rendered server-side to HTML; the editor is a separate React SPA.

The distinguishing idea: every content type has an `AGENTS.md` describing how AI
should generate its content.

Building or changing a content type? Read "Accessible content types" first: WCAG 2.2 AA is required.

## Repo layout

```
server/          Express backend, rendering pipeline, SQLite (better-sqlite3)
  src/
    db/          connection, migrations
    media/       image processing and file storage for the media library
    models/      entries, users, sessions, pages, media (data access)
    wordpress.js reads the stories of the news site
    import/      saving stories and people from another system, and reading T4
    pipeline/    composition, page, driver, renderer, context, helpers
    types/       content type registry, loader, and writer (saves from the type editor)
    api/         editor, media, types, auth, public, preview routes
    middleware/  auth
    cli/         create-admin
    styles.js    compiles the public site's CSS with Tailwind
    seed.js
templates/shared/partials/  HTML that several types share, e.g. {{> shared/accordion}}
content-types/   one folder per type: schema.json, driver.js, template.hbs, AGENTS.md
                 (some also have component.js for client-side behavior)
assets/css/      public-site CSS around the templates' Tailwind classes (NOT the editor's styles)
taxonomies.json  which kinds of terms there are (topics, departments, ...)
docs/            general notes for people using the CMS, shown at /docs in the editor
assets/js/       browser modules that the component.js of several types import
editor/          React + Vite editor SPA
  src/
    contexts/    AuthContext
    hooks/       all stateful logic lives here
    pages/       route-level components (CompositionEditor, EditorLayout, LoginPage, *Section)
    components/  presentational: document/, nav/, blocks/, fields/, types/, etc.
    utils/       status.js
```

## Running it

Two terminals — backend and editor run separately in dev:

```bash
# Backend (Express on :3000)
cd server && npm run dev

# Editor (Vite on :5173, proxies /auth /editor /preview /api /assets /uploads → :3000)
cd editor && npm run dev
```

First-run / after a reset:

```bash
node server/src/seed.js               # resets DB, seeds sample content
node server/src/seed-scu.js           # or: the Santa Clara site; replaces all content, keeps users
node server/src/seed-scu.js --home    # only the content of its home page
node server/src/seed-scu.js --terms   # only the terms for policies, if there are none
node server/src/import-scu.js /academics/   # then: the pages below one of its sections
node server/src/import-scu.js /giving/contact-us/ --blocks   # only the content of one page
node server/src/import-scu.js /cas/ --only faculty,academics --skip 'news/*'   # only parts of a section
node server/src/import-scu.js /cas/english/ --depth 6   # a department with its people and stories
node server/src/import-policies.js                 # the policies, with the pages that list them
node server/src/import-programs.js                 # majors and minors, after the page that lists them is here
node server/src/import-programs.js --departments   # only the departments of all schools
T4_TOKEN=... node server/src/import-t4.js --section 13104 --url /academics/stories/ --dry-run
node server/src/cli/create-admin.js   # creates the first admin (prompts)
```

Public pages render at `http://localhost:3000{path}` (Express, not Vite).
Draft preview is `http://localhost:3000/preview/page/:id`, for signed-in users only.
`CMS_DB` and `PORT` start the server with another database or port, such as to look at a trial import; photos still go to `data/media`.

## Conventions

- **JavaScript, not TypeScript.** JSDoc for types. Don't convert to TS.
- **Hooks own logic; components are presentational.** State and side effects live
  in `hooks/`; components take props and render. Follow this when adding features.
- **One field-control interface:** every field control takes
  `{ name, schema, value, onChange, error }`. `FieldRenderer` dispatches on
  `schema.type`. Add a new field type by writing a control with this interface
  and adding one `case`.
- **Plain text controls are a `GrowingTextarea`**, as tall as their text, so nothing is cut off beside the preview.
  For a `text` or `heading` field it is `singleLine`: long text wraps, but line breaks become spaces.
- **Pages and blocks share `EntryCard`** for editing. Don't fork it.
  On layouts it holds its own draft and Save button; in the page document the parent holds the draft (`fields` + `onFieldsChange`).
- **Only blocks get a frame; list items are rows** (`ArrayField`), split by lines, one open at a time.
  Don't put a `BlockCard` inside a `BlockCard`: a box in a box is what this replaced.
  `BlockCard` sets `--card-inset` so the lines can reach its edges.
- **A block's derived title shows only while it is collapsed.**
  Expanded, the header is the type name, because the title's field is in view.
- **Editor UI colors are neutral tokens** in `editor/src/theme.css` (`ink`, `line`, `panel`, `warning`, `danger`), modelled on Payload CMS.
  Brand colors stay out of the chrome, except `sky` for drag and selection.
  Build controls from `Field`, `inputClass`/`controlClass` (`fields/styles.js`), `SelectInput`, `Button` and `AddButton`.
- **A list says how many items it takes**: `Field` prints `minItems` and `maxItems` beside the label, and `ArrayField` the count below.
  So leave `maxItems` out where a list may be any length, as in `accordion`; a high "just in case" number would show too.
- **A photo that text runs around is the `image` block's `position`**, not HTML in the text.
  `"floatField"` in a schema names the field with the side.
  `renderCompositionGrid` then puts the block and the text section after it in one `.float-row`; without such text the photo is on its own.
- **`photo-grid` is for two or more photos side by side, `image` for one.**
  They stay apart because only a single photo can have text around it.
  Its driver works out the rows from the sizes of the files, which it gets from `context.loadImage`.
- **`"itemLabel": "photo"` on a list names its items**, in lowercase: "Add photo", "Photo 2".
  A list whose items have an image shows it in each closed row (`useThumbnails`).
  If items need nothing but that image, its button adds several at once (`ManyMediaPicker`).
- **`setAll: true` on an enum inside a list** adds a control above the list that changes every item, after a warning (`SetAllField`).
  Nothing is stored for it, only each item's own value; the field needs a `default` for items that have none.
- **Ask with `ConfirmDialog`** when a warning needs details; `window.confirm` is fine for one line.
- **Entry labels are derived, not stored.** Only documents (`page`, `layout`)
  have a real title/name field — it's content: it seeds the slug, the URL, the
  page tree, and `<title>`. Blocks store NO internal label field; their schema
  points `display.title` at the field(s) that already identify them
  (`["headline"]`, `["items.0.heading"]`, `["body"]`) and
  `utils/displayTitle.js` reads the label back out. It takes a fallback chain,
  walks dotted/indexed paths, unwraps `heading` objects (`{level, text}`), and
  strips richText HTML. Consequence: a block card's header is **read-only** —
  you rename a block by editing its real content in the card body. Only add a
  stored `label` field to a type with no human-readable content at all.
- **Resolve a known entry's schema by `content_type_id`** (`byId[…]`); find types
  by role via `entryType`; use `byName` only for user-picked types (block picker).
  Don't hardcode type-name strings in logic.
- **References store entry IDs**, never names/slugs/paths. URLs use IDs too.
- **The page slugged `home` serves the site root `/`** (`api/public.js`). There is
  no separate "homepage" flag or config — it's a slug convention.
- **Role gates live in `api/editor.js`**: create/update need contributor+,
  approve/delete need editor+. `APPROVER_ROLES` in `editor/src/utils/roles.js`
  mirrors the server gate — if you change one, change both.
  The one exception is a story of the news site that was never published: contributors can delete it too (`canDelete`).
- **richText is sanitized on save** (`server/src/sanitize.js`, allowlist from the
  schema's `allowedTags`), unconditionally in `createEntry`/`updateEntry` —
  unlike validation, drafts can NOT skip it. Templates may `{{{...}}}` richText
  only because of this; never render a richText value that didn't go through save.
- **richText edits in Tiptap** (`fields/RichTextField.jsx`): the toolbar and
  keyboard shortcuts are derived from the schema's `allowedTags`, so the editor
  can only produce markup the sanitizer keeps - anything looser would silently
  vanish on save. StarterKit's `trailingNode` is off (it serialized a junk
  `<p></p>` after a trailing heading/list), link `target`/`rel` output is
  suppressed (sanitizer strips them anyway), and an empty doc reports `''`,
  not `<p></p>`, so required-validation and derived titles keep working.
  Content typography for the editing surface is `.richtext-body` in
  `index.css`; the public site styles the same tags separately in
  `assets/css/components.css` (lists come out of Tiptap as `<li><p>…</p></li>`).
- **richText input surfaces beyond the toolbar** - all gated by `allowedTags`,
  none can produce unsanctioned markup: a slash menu (`richTextSlash.js` +
  `@tiptap/suggestion`; type `/` to insert/convert blocks - note the plugin
  resolves items async, so `onStart` fires with `[]` and the real list arrives
  a microtask later), a `Placeholder` hint (CSS hooks `.is-editor-empty` /
  `.is-empty` in `index.css`), and a selection `BubbleMenu` with the marks and the paragraph style.
  Both the bubble menu (`appendTo`) and the slash menu (portal) render into
  `document.body`, so nothing inside a card can clip them. Keep `@tiptap/*`
  packages on the SAME patch version: their peer deps are exact-pinned, so a
  lone `npm i @tiptap/foo` (latest) can refuse to resolve.
- **A `table` field holds `{ columns: [{ text, short? }], rows: [[string]] }`, plain text only** (`TableField`, `useTable`).
  The first row and column are always headings, and a row with only its first cell is a heading for those below it.
  There are no merged cells, colors, widths or "layout tables" on purpose: they are what makes tables inaccessible.
- **`server/src/tables.js` has every rule about tables**: the limits, what is an error, what counts as a number, and whether a table has values to compare or only puts things side by side (`isLayoutTable`).
  The editor imports it, so that a pasted table and an imported one turn out the same; don't write those rules twice.
- **A table pasted into the page's text never stays HTML** (`convertTables` in `utils/tables.js`).
  Values become a block of the allowed type that has a `table` field; layouts become lists with columns or text, and `DocumentMessage` offers "Make it a table".
- **A `content` field is text with blocks in between, inside of one block**, such as an item of an accordion.
  Its `allowedTypes` in the schema says which blocks it takes, and `server/src/content.js` has the rules, which the editor imports.
  See "Content fields".
- **Links have one popup** (`LinkPopup`), a card that shows where a clicked link leads, or the form to set that.
  The editor holds which text it is for (`richTextLinks.js`), so open it with `openLinkForm`; anything that shows a rich text editor must also render `LinkPopup`.
- **A field for where something leads has the type `url`** (`UrlField`), a string that is a path here or a full address, checked on save.
  It has the same search as links in text (`useLinkOptions`, `LinkOptions`).
  Use `text` for an address that is never a page here, such as a video or a social profile.
  What counts as an address is in `toHref` (`utils/links.js`) and `URL_VALUE` (`server/src/validation.js`); if you change one, change both.
- **A `url` field with `"headings": true` can also lead to a heading of its own page**, stored as `{ block, index, count, text }`.
  `server/src/headings.js` has every rule about that, and the editor imports it; see "Links to headings".
- **A field for any number of fixed options has the type `choices`** (`ChoicesField`), a list of values; `enum` is for one of them.
- **`"nameFrom": "url"` on a text field** lets it stay empty when that link leads to a heading or a page here, whose name shows instead.
- **`findLinkedPage` (`models/links.js`) decides which page a URL leads to**, for the previews and for the card's "No page at this address".
  Don't look it up in the page tree, which has no stories or people.
  Links in text still store a path, not an ID, so they break when a page moves.
- **The paragraph style is one choice**: Text, Lead, or a heading from 2 to 5, as far as the field allows them.
  `buildTextStyles` (`fields/richTextStyles.js`) feeds both the toolbar's and selection bubble's `TextStyleMenu` and the slash menu, so add a style there.
- **Lead text is `<p class="lead">`, or `<ul class="lead">` for a whole list**, offered only by richText fields with `"textStyles": ["lead"]` in their schema.
  The editor extension (`LeadParagraph`), the sanitizer, and the CSS in `index.css` and `components.css` must agree, as with list styles.
  It is for whole paragraphs and lists that aren't inside of a list or quote; the extension takes it off elsewhere.
  On a list it is on the `ul` or `ol`, never on its items, so that the bullets grow too.
- **List styles are a three-way contract.** The toolbar's list-style picker
  writes `<ol type>` (native attribute; `1`/`a`/`i`/`A`/`I`) and marker classes on
  `<ul>` (`list-disc`/`list-circle`/`list-square`/`list-none` - no HTML attribute exists
  for ul). All three layers must agree: the editor extension
  (`MarkerBulletList` + `defaultBulletMarker` in `fields/richTextLists.js`,
  picker in `RichTextToolbar.jsx`), the sanitizer allowlist
  (`ALLOWED_ATTRIBUTES`/`ALLOWED_CLASSES` in `server/src/sanitize.js`), and
  CSS in BOTH `.richtext-body` (where `ol[type]` needs explicit re-mapping -
  the author-level `list-style: decimal` beats the presentational hint) and
  `assets/css/components.css` (where `<ol type>` renders natively). Adding a style
  variant means touching all three or it silently vanishes on save. Restyling
  targets the selected or innermost list with `setListAttributes`, NOT
  `updateAttributes` (which would also hit ancestor lists of the same type).
- **A list without bullets is still a list to screen readers.**
  Safari forgets that when CSS takes the bullets away, so `sanitize.js` puts `role="list"` on `<ul class="list-none">` at every save; don't write the role anywhere else.
- **A list's columns are a class too** (`list-columns-2`, `list-columns-3`; none for one), so a list with columns stays plain text and needs no block type.
  They are set in the menu of the dots beside the list (`ListColumns`), only in the page document.
  The extension (`ListColumnsAttribute`), the sanitizer, and the CSS in `index.css` and `components.css` must agree here as well.
- **Changing bullets to numbers keeps what is set on the list** (`ListToggle`), which Tiptap's own command drops.
- **Bullet markers default to a depth cycle.** A bare `<ul>` means "auto":
  markers cycle disc → circle → square per list ancestor (ol counts too, like
  the UA stylesheet) and wrap after three levels; the classes above are
  explicit overrides only, so the picker stores `null` when the chosen marker
  equals the depth default. The cycle lives in THREE places that must stay in
  sync: `defaultBulletMarker()` (drives the picker's active state), the
  `.richtext-body` depth CSS in `editor/src/index.css`, and the wrap rules in
  `assets/css/components.css` (levels 1-3 there ride on the browser's own UA
  cycle). All clamp at six ancestors - deeper stays square.
- **`@/…` import alias** maps to `editor/src/…` and needs BOTH `jsconfig.json`
  and the `resolve.alias` in `vite.config.js`.

- **A type's `component.js` is its client script.**
  A page loads it once from `/assets/components/<type>.js`, however many of its blocks it has (`context.components`).
  So write it as a plain module that listens on `document`, never as a `<script>` in the template.
- **Client scripts are for what HTML and CSS can't do.**
  The accordion's items are `<details>` and work without it; the script only opens or closes them all, and CSS (`:has`) picks the button's label.
  The slideshow (`carousel`) scrolls sideways without its script, which adds the buttons and the timer.
  Hide a control that needs its script with `@media (scripting: none)`, which also covers the side-by-side preview.

## Gotchas (these have bitten us)

- **Tailwind class names must be complete strings in source.** Never build them
  dynamically (`` `bg-${x}` `` or `.replace('text-','bg-')`). `utils/status.js`
  returns full `text-…` and `bg-…` strings on purpose.
- **Memoize derived maps in hooks.** `useContentTypes` wraps `byId`/`byName` in
  `useMemo`. An unmemoized object identity each render makes dependent effects
  loop (the "flickering" bug).
- **URL-restore effects run once, gated by a `useRef`.** Effects that sync state
  from the URL on load (e.g. restoring a selection) must not re-fire
  on click-driven navigation, or they fight the click handlers.
- **`api` from `useApi` is stable — put it in effect deps.** It's a `useCallback`
  over `[navigate, logout]`, and `AuthProvider` memoizes `logout` and the context
  value precisely to keep it that way. If you make `login`/`logout`/`value`
  unstable there, every `api` consumer re-runs its effects each render.
  Don't copy `api` into a ref to work around that.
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
  rendering its approved revision.
- **`useCompositionBlocks` only guarantees `blocks` when `loading` is false.**
  `blocks` mirrors the composition one-for-one (callers pair it with rows by
  index), so an unfetched block is present with `entry: undefined` and a failed
  one with `entry: null`. The canvases gate on `loading`, but `CompositionEditor`
  computes "Last saved" before that gate. Never dereference
  `block.entry` bare; that blank-screens the whole editor.
- **Editor tests** (`cd editor && npm test`): jsdom + Testing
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
  `display.title` uses. `EntryCard` passes them to `ArrayField` as `itemErrors`,
  which shows each on its control, or on the item's row while it is closed.
- **A list with `minItems` needs its items also without `required`**; one that nobody added to is missing from the fields, and counts as empty.
- **`createEntry` validates by default; pass `validate: false` for editor drafts.**
  Empty blocks are created unvalidated and filled in later.
- **A draft may be saved with errors, but not published.**
  `updateEntry` with `validate: false` only refuses `malformed` data (the wrong kind, such as a number for a text); links are still checked in full, because their form is all they have.
  The approve route refuses while `findErrors` (`models/entryErrors.js`) finds any, so scripts that call `approveEntry` themselves aren't checked.
- **Only blocks that publishing would change count as errors**: pending ones that are still on the page, and not in a sidebar that is off.
  A stricter schema must not block a page whose old blocks are live already.
  The server says how many as `error_counts` on the entry, by place (`details`, `body`, `sidebar`, `composition`).
- **The layout slot is a `slotPosition` index, not a marker row in the data.**
  The layout's own `slotPosition` field wins; the schema's `composition` field is the fallback.
  Composition rows are uniformly `{ row: [...] }`.
  The renderer (`pipeline/page.js`) and the editor (`useLayout`, `LayoutCanvas`) slice by this index.
- **`slug: { source: … }` is only read for pages and layouts.** `createEntry`
  gates on `needsSlug` (`entryType === 'page' || 'layout'`); blocks always get
  `slug: NULL`. A `slug` key on a block schema is dead config — don't add one.
- **Each migration runs once per database**, tracked by SQLite's `user_version` (the file's number).
  Add a new numbered file; never edit one that has already run somewhere.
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
- **Public-site CSS is built by the server**, from `assets/css/` and the templates; the
  editor's Tailwind styles are separate under `editor/`. Don't conflate them.
  In dev, `/assets` must be in the Vite proxy for preview CSS to load.

## Public site CSS

Templates are styled with Tailwind classes.
`server/src/styles.js` compiles them with the files in `assets/css/` to `assets/css/build/site.css`, which isn't in git.
That happens at boot, after a type is saved, and in `npm run dev` also when a template or CSS file changes.

- **The build adds a version to every `url("/assets/...")`**, from the file's content, and `/assets/...?v=` is cached for a year.
  So refer to images and fonts that way, and restart the server after replacing one.
- **Everything must be in a layer**: `theme`, `base`, `components`, `utilities`, `site`, in that order.
  A rule outside of them beats every Tailwind class; a test checks this.
- **Templates name purposes, not brand values**: `text-heading`, `font-heading`, `border-line`, `bg-card`.
  `theme.css` gives those names the generic look, and the theme in `site.config.json` (`"theme": "scu"`) gives them other values.
  Add a name only when a theme needs another value or several types share it.
- **Every `h1` to `h6` gets `font-heading` from `base.css`**, so templates don't repeat it; use the class only for other elements, such as a byline.
  In the Santa Clara theme that is Minion Pro, and its few sans headings (accordions, footer) are one rule in `themes/scu.css`.
- **Colors that depend on the background** are variables in `base.css` (`--text`, `--heading`, `--link`, `--btn-…`).
  `.bg-dark`, `.bg-brand` and `.bg-accent` change them; `card` sets them back, because a card is light on any background.
- **Write class names out in full**, also in `driver.js`; Tailwind can't see `grid-cols-{{columns}}`.
  Print the choice as a data attribute and use `data-[columns=3]:…`, or let the driver return whole class names.
  `bg-{{background}}` and `btn-{{style}}` work because `components.css` has those itself.
- **Give `renderImage` `loading="eager"` only for the photo at the top of a page**: it also gets `fetchpriority="high"`, which helps only if few images have it.
- **`form-embed` only shows forms of the services in `formHosts` (`site.config.json`) in a frame**, because they look like part of this site.
  Any other address gets a link only.
- **`people-list` shows about each person what its field `show` lists**; the style only decides the looks.
  `beside` with the `photoSize` `large` is for profiles; the import of Santa Clara uses it for them.
- **`people-list` shows one picture for everyone without a photo**, `personPhoto` in `site.config.json`; without that setting their space stays empty.
  It is decoration, so its `alt` is empty, and it is never stored on a person.
- **What several templates share is a component** in `components.css`: `btn` (with `btn-secondary` or `btn-tertiary`), `card`, `link-row`, `pager`.
  Use those before writing the same classes again, and add one when a set of classes repeats; `@apply` works there.
  In the template, add only what is special about that place: `class="btn mt-4"`.
- **A component with HTML of its own is a partial** in `templates/shared/partials/`, such as `{{> shared/accordion items=questions}}`.
  Its comment says what it takes.
  The accordion prints each `body` as HTML, so pass it a content or richText field only; map other field names in the driver.
  Its `style` is `lines`, or `white` or `tinted` for cards; give cards an outline when open, never a border, or the text moves.
  A partial that needs a type's `component.js` asks for it with `{{useScript "accordion"}}`.
- **Every link that looks like a button comes from `shared/button` or `shared/button-list`**, which leave out half-filled ones.
  Pass the style as `style`, and what it is without a choice as `fallback`.
- **Icons that link to social profiles come from `shared/social-links`**, in the footer and the section banner; `pipeline/social.js` has the icons.
- **Cards, stories and people share their look**: `shared/item-grid` draws all styles of `cards`, `story-list` and `people-list`.
  Each driver turns its content into the items that the partial takes, so change the look there and never in one of the three.
  The options in their schemas are the same too, but a block only offers a style that its content always suits: `tile` is for cards only, `round` not for stories, and `links` not for cards.
  `sharedLooks.test.js` checks that, and `docs/display-styles.md` explains it to editors, so update both.
  Faces need `photo="square"`: people always have it, and cards have the field `photoShape` for it.
  `policy-list` stays apart on purpose, because it has another use.
  `program-list` draws its cards with `item-grid` too, but its style `list` is its own.
- **`item-grid` goes by the width of its place, not of the screen**: `columns` is the most it shows in a row, and `--least` how narrow an item can get.
- **A partial also sees the fields of the block that uses it**, so pass every option whose name the block could use for something else.
- **Some partials take HTML**, such as `{{#> shared/header-menu}}...{{/shared/header-menu}}` and `shared/record-list`, whose block is one item.
  In such a block, `../` doesn't reach the partial: use `@root` for the fields of the list.
- **A silent video in the background needs `{{> shared/video-toggle}}` beside it**, which starts it, unless motion is turned off, and lets visitors pause it.
  Never use `autoplay` instead.
- **A type's own class name comes first in its template** and is what the CSS for the space between blocks goes by.
  Beside a sidebar, `carousel`, `video`, `split-display`, `spotlight` and `stats` get their gap from the rule for `.page-content` there.
- **The rest of the CSS is for what classes can't reach**: rich text (`rich-text` with `rich-text-compact`, `-card` or `-ruled`), backgrounds, and the space between blocks.
  Each template keeps one class with its own name (`cards`, `accordion`) for those rules.
- **`site` is for a theme that must change a template's own classes.** Prefer a token.
- **Tables come from `{{> shared/table table= title= hideTitle=}}`.**
  Where there is little room each row becomes a list, with `stacked:`, which goes by the width of the block and the number of columns (`data-stack`).
  It keeps ARIA roles on the elements, because `display` takes the table's own away.
- **A type can't have the name of a Tailwind class**, because its name is a class in its template; so it is `data-table`, not `table`.
- **`side:` styles a block in the sidebar**, e.g. `side:grid-cols-1`.
- **There is no Tailwind reset**, because it takes the looks off headings and lists; `base.css` has ours.
- **The space between blocks is in `components.css`** ("Space between the blocks of a page"), by what two neighboring rows hold.
  In the main column blocks have no vertical padding of their own, so don't add any to a template: the gaps would add up.
  The last block gets its space to the footer there too, unless it goes from edge to edge.
  Stories, people and side columns keep the padding of their blocks.
- **The rows of a composition have the class `row`**; use that in CSS, not `grid`, which other elements have too.

## Large blocks of the home page

`theater-hero`, `stat-stairs`, `news-feed`, `collage`, `events-photos`, `perspectives`, `story-tabs` and `next-steps` were made for the home page of scu.edu.

- **Each has its CSS in `assets/css/blocks/<type>.css`**, because classes can't express most of it; `blocks.css` has what they share.
- **Never use the name of another type as a class in there**: `.story` in `story-tabs.css` once made every link in a story dead.
  A test checks this.
- **Their root has the class `full-bleed`**: it goes from edge to edge and has its space above and below inside, so the gap rules leave it alone.
- **A heading with a part in italics is one `heading` field and a text field `italic`** that repeats those words: `{{{renderHeading heading italic=italic}}}`.
  Words that aren't in the heading change nothing.
- **What several of their scripts need is in `assets/js/`**: the video player, the label at the pointer, reveals on scroll, and events for Google Tag Manager.
- **An entrance hides things only under `[data-reveal="waiting"]`**, which `reveal.js` sets, so nothing stays hidden without it.
- **At the top of a `component.js`, start things after the constants they use**, or the first call throws.
- **On narrow screens the scripts move elements instead of using CSS `order`**, so that the keyboard follows what is seen.
- **`videoPlayer` in `site.config.json` is the folder of a Video.js skin.**
  The host of Santa Clara's only allows it on www.scu.edu, so elsewhere, also on localhost, the browser's own player is used.
- **News and events are fetched by the visitor's browser** from WordPress and LiveWhale.
  Use only text, links and the addresses of photos from there, never HTML, and always give the block a link for when they fail.
- **`events` works with any LiveWhale widget**, whatever its look: `readEvents` in its `component.js` goes by what they share.
  Its classes are in the `<template>` of `template.hbs`, because Tailwind doesn't read `component.js`.
- **`events` blocks in the style `list` that follow each other look like one list**, until one has a heading.
  So only the last has the button, and "No events to show right now." shows only if none of them has any.
- **The shapes in `assets/images/shapes/` are masks**, which browsers only load from the same site, so they can't stay on assets.scu.edu.
  The theme's own images are in `assets/images/scu/`, so that they load without a connection to another server.

## Santa Clara site

The `scu-site` branch rebuilds scu.edu on this CMS.

- **Keep its commits apart from CMS work**: site commits start with `SCU:`, general CMS updates don't.
- **Its look is the theme `assets/css/themes/scu.css`**; keep its values out of the templates and the generic CSS.
- **`scu/policies.js` has the areas and categories of the live site's policies.**
  They are only added to an empty taxonomy, so that renamed or deleted ones don't come back.
- **`import-policies.js` copies the policies from the live site**, with the index, the alphabetical index and "About".
  Set `CMS_DB` to try it on a copy of the database.
  Running it again updates policies that changed there, and leaves alone what was edited here unless given `--replace`.
- **`import-programs.js` turns the cards of `/cas/academics/undergraduate-majors-and-minors/` into programs** (`scu/programs.js`), and puts a `program-list` in their place.
  A card there can hold several programs: its photo and text go to the one it is named after, or else the text goes to the department's term.
  Importing that page again with `import-scu.js --replace` or `--blocks` brings the cards back, so run this one after it.
- **`scu/policyText.js` must not change a policy's text**: it keeps numbering, line breaks and heading levels, and throws on what it can't place.
  What it writes must also survive the editor unchanged, or opening a policy makes it "Modified".
- **`scu/pages.js` has what both imports of web pages share**: fetching, saving and pointing links at the new pages.
- **Its brand color variables have the names and values of `scu.min.css`** on assets.scu.edu.
  Use the purpose ones (`--link`, `--heading`, `--btn-…`) for text, links and buttons.
- **The brand font isn't in git**, because this repo is public; `themes/scu.css` says where to get it.
- **Minion Pro loads from Santa Clara's Adobe Fonts kit**, linked in the layout template.
  The link is for `print` until it has loaded, so that it doesn't hold up the page; its `<noscript>` copy is also what the side-by-side preview uses.
  Its files may not be copied, so offline the headlines fall back to Georgia.
- **The header's phone menu is a `popover`**, because it needs no script and the preview blocks those.
- **Photos aren't in git either.**
  `seed-scu.js` downloads them from scu.edu into the media library once, and makes the page without them when offline.
- **The home page's content is in `scu/home.js`.**
  `node server/src/seed-scu.js --home` replaces only the blocks of that page and publishes it.
- **Nav links use a path for pages that exist here** and the full scu.edu URL for the rest.
  Change the link in `seed-scu.js` when a page is added.
- **`import-scu.js` copies a section from the live site**, e.g. `node server/src/import-scu.js /academics/`.
  Run it after `seed-scu.js`, which removes the imported pages again.
  It skips pages that exist unless given `--replace`, and points links across the site at the new pages.
  `seed-scu.js` makes the pages in the header itself, such as `/academics`, so those sections need `--replace`.
  `--depth 0` copies only the page itself, as was done for `/athletics/`, `/campus-life/` and `/globalengagement/`.
- **`/globalengagement/` is `/global` here**, with everything below it: `localPath` (`scu/site.js`) renames sections.
- **The import gives a department its layout, name, menu and footer** (`readDepartment` in `scu/convert.js`), and leaves `layout` empty on the pages below it.
  `scu/layouts.js` has both layouts, for the seed and the import.
- **A school's logo there is a character of an icon font**, so `scu/lockups/<name>.png` has a picture of each, which the import puts in `departmentLogo`.
  Add one before importing another school, or its header shows the name.
- **Each part of a section can have a menu of its own there** (`nav.root`); the import turns those pages into roots of a section navigation.
- **`/cas/` is too large for one go** (over 2,000 pages), so import it in parts with `--only` and `--skip`.
  Import its departments by their own addresses, as `/cas/english/` with `--depth 6`, or their older stories are left out.
- **`normalize` (`scu/convert.js`) rewrites what needs scripts there**, such as answers in dialogs, before the blocks are read.
- **Directories from the phonebook become links to it** (`scu/phonebook.js`), until there is a sync.
- **The import and the seed make a `hero` only for a photo, or a headline that differs from the page's title.**
- **A video behind a headline becomes a still image** of it.
  One beside a headline (`sdj` there, "split display jumbotron") becomes a `split-hero`, which plays the live site's file over a still image.
- **A colored band with a photo beside its text becomes a `cta-band` with `photoPosition: "beside"`**, as on `/faculty-and-staff/`.
  It is as wide as the content and its element is `cta-beside`, because the CSS for `cta-band` is for bands that go from edge to edge.
- **A block from `convertPage` can have a third part, the background of its row**, by what the live site's color is called here (`BACKGROUNDS`).
- **Photos side by side there become one `photo-grid`** (`rowOf` in `scu/convert.js`), with rows right below each other in one block.
  "Left: ... Right: ..." below two photos becomes their captions.
- **Slides become a `carousel`, unless their captions start with a name** ("Study: ..."); those become cards.
- **Events become a list of all that the widget has**, except for the widgets in `CARD_WIDGETS`, which are cards there.
  The link below them goes to the calendar of the section (`CALENDARS`), which a page there doesn't say.
- **One story or person beside its photo (`person-spotlight` there) becomes a `spotlight`**, with its color and side.
  The heading and button lead to the same place there, so ours has one link (`driver.js`).
- **A photo beside a heading, text and at most one link becomes a `split-display`**; with more than that it stays an image and text.
- **A photo at the left of a text that starts with a name in bold becomes a card** with the style `beside` (`readNamed`), as on `/cas/initiatives/sinatra-chair-in-the-performing-arts/`.
  If the name starts a sentence, it is the heading and also stays in the text, as on the pages of the Vari Fellows.
  Teasers of stories (`media` there) get that style too.
- **A card there with a photo but no heading is named by its first sentence, if that starts with a link** (`readLinkedCard`), as on `/cas/initiatives/sinatra-chair-in-the-performing-arts/brian-thorstenson/`.
- **Links that open the "Leave Santa Clara University's Website?" dialog lead straight to the other site** (`leavingTo`).
- **The Translate box of department pages is left out**, because its links translate the live page.
- **A table that only puts links in columns becomes a list with columns and no bullets** (`linkColumns` in `scu/convert.js`), as on `/services/`.
  So does a grid with one link in each cell (`linkGrid`), as on `/cas/academics/departments-and-programs/`.
- **The import takes the menu from the live site**: its order, its names, a `link` for each item that isn't a page here, and `hideFromMenu` for pages it leaves out.
- **Pages about one person (`full-profile` there) become people**, not stories, with the start of their text as `summary` (`scu/people.js`).
  Cards that only lead to the profiles below their page become one `people-list`.
- **A story called "Ann Lee, Class of 2011" becomes a person** (`alumAsPerson`), with the line below its title as the job, as on `/cas/english/life-after-scu/why-english/`.
- **Staff with contact details become people below the page that lists them**, and its `people-list` has them in the live site's order (`orderStaff`).
  So a new colleague must also be added to that list.
  They are recognized by a round photo and an email, or by a photo at the left and a "Contact form" link to the phonebook (`readStaffRow`); the second kind becomes the style `beside`.
  Students with a line "Major: ..." and a class year, after their name or as "Graduation Year: ...", become people too (`readStudent`), without a page and with those lines as their `listText`.
  So do fellows with a class year after their name and a line "Faculty Mentor: ..."; the link on the mentor stays, because `listText` can have links.
  Each group gets its own list, with the heading above it as the list's own, so that the names are below it.
- **Every story and profile below a section becomes a story or person** (`isRecord` in `scu/convert.js`), with the department that it is in (`departmentAt`).
  A list of all stories becomes one `story-list` (`withStoryList`), and a list of profiles that T4 makes becomes a `people-list` (`readProfiles`).
  A story without text there gets the address that other pages have for its title as `externalUrl`, or else that of the same story on the news site (`addressInNews`).
  If that address is in the old news section (`/news-and-events/`), its text, photo and author come here instead of a link (`oldNewsStory`), because it isn't on the news site.
- **A list with numbered pages there gets all but the first from a JSON file** (`scu/storyFeeds.js`), so the HTML never has all of it.
  An archive of a section, as on `/cas/english/news-events/`, becomes a `story-list`, and its stories on other sites become stories with an `externalUrl`.
  One with stories from anywhere that share a tag there, as on `/cas/faculty/`, becomes a list of a tag here (`TAGGED`); add others to that.
  Lists with fewer than five per page are teasers picked with a tag in T4, and stay cards.
- **Profiles get their phone and office from the public phonebook** (`contactOf` in `scu/phonebook.js`), as a script does there.
  Emails that it only shows to those who log in are left out.
- **Videos from Vimeo that play by themselves there wait for a click here**, like all others.
- **The main page of a department has the department's name as its title**, which the banner shows as the `h1`.
  A headline in a band of it, such as "English: From Page to Digital Age", is an `h2` there.
- **A box beside a page there becomes a `side-card`** with its photo and button (`sideCard`); several buttons become links in its text.
- **The only button of a card there is the card's own button** (`cardButton`), unless the heading leads somewhere else.
- **The band with a title, social links and a box of links at the top there becomes a `section-banner`** (`findSectionBanner` in `scu/convert.js`).
  `scu/sectionBanners.js` keeps one for a whole section, on its top page, and points the links at our headings.
  A link goes to the heading with its own text, because some lead to the wrong place there.
- **The banner of a department there (`subheader`) becomes a `section-banner` in the style `department`** on its main page, and shows on those below.
  Its photo is found by its full address, because names such as `music.jpg` are common.
- **`scu/departments.js` has the departments of Engineering and Business**, named as in their banners and not as in the live menu, because "Department of" needs the exact name.
  After each import, `linkDepartments` points the terms at the pages that are here now.
- **A page below one with the same header there only follows it** (`isInside` in `import-scu.js`), so `/cas/biology/` can be imported by its own address and keeps its own name.
- **`--blocks` replaces only the content of one page that is here already**, and keeps its layout, sidebar and settings.
  Use it for a single page below a section, because `--depth 0 --replace` would treat it as a section of its own.
  It refuses a page with unpublished changes unless given `--replace`.
- **A table with values becomes a `data-table`, named by the heading above it** (`addDataTable`); one with links or images in it doesn't, because cells hold plain text.
  Names and short lines in a layout table become lists with columns below their headings (`addLists`); any other table stays text.
- **A department inside of another gets its own name, menu and footer**, as `/giving/institutional` does.
- **What comes after the row with the sidebar there goes over the full width here too** (`FULL_WIDTH` in `scu/convert.js`), as on `/cas/initiatives/`.
  `convertPage` marks it with a part of its own between the blocks, which `savePage` turns into the row's `fullWidth`.
- **A photo that floats there keeps its side** (`floatOf`), as on `/giving/how-to-give/catala/`.
  One in a narrow column beside text (`isBesideText`) goes to the left, such as the cover of a book; the text after that row is a section of its own, so that it starts below the photo.
  A gray line (`text-muted`) alone with a photo in its box is its caption (`captionIn`).
- **A paragraph that only looks like a heading there (`<p class="h4">`) becomes one** if it introduces what follows (`introduces`), and keeps its link.
- **A heading there that only says "By Ann Lee" becomes bold text** (`isAuthorLine`), because it introduces nothing.
- **A paragraph that is only indented there becomes a quote** if it is in quotation marks, or long and all in italics (`isIndentedQuote`).
- **Centered text there stays centered only in bands, or if it is a quote** with its source (`isCenteredQuote`).
- **Stories with photos in a sidebar there become `cards` in the style `framed`** ("More About Cruz").
- **A photo with only a "Make a Gift" button gets the headline "Support Santa Clara Students"** (`GIFT_HEADLINE`), because a `cta-band` needs one.
- **The import keeps line breaks**, and joins short lines that are a `<div>` each, such as an address, into one paragraph.
  In text of one line, such as a heading, a break becomes a space, so read that with `textOf`, never `textContent`.
  Every richText field must have `br` in its `allowedTags`, or the words on both sides run together; a test checks this.
- **What is in an item of an accordion there goes through the same patterns as a page** (`readContent`), and stays in its place.
  Blocks that an accordion can't have, such as cards, become text, photos and buttons (`asContent`).
- **"White Card" and "Light Beige Card" accordions there are the styles `white` and `tinted`** (`ACCORDION_STYLES`), and a change of style starts a new block.
- **`/giving/` needs `--depth 5`**, or its profiles are left out.
- **The imported text isn't in git**, because this repo is public.
  `scu/convert.js` turns the live site's HTML into blocks, so add a pattern there when a section uses another one.

- **`import-t4.js` copies stories and profiles from T4's API**, as stories and people.
  Start with `--dry-run`, which saves nothing and shows how T4 stores the first item.
- **It must never write to T4**, so `import/t4Client.js` can only send GET.
- **`scu/t4Map.js` is all that knows Santa Clara's fields and types.**
  Another system needs only its own reader that makes an `ImportRecord` (`import/records.js`).
- **T4 gives a field by its own name, not the label editors see**: "Group" is `Group_23`, and "Personal Web site" is `URL`.
  The report lists filled fields that nothing was done with, so check that part when adding a type.
- **The `imports` table remembers what came from where.**
  Importing again updates what has changed, and leaves alone what was edited or deleted here unless given `--replace`.
- **Two profiles with the same phonebook ID become one person**, with both departments.
- **Photos of people are remembered by their full address**, never found by file name: many are called `headshot.jpg`.

## Status model

**Approving and publishing are one step.**
The editor always says "Publish"; the code, the route and the stored fields say `approve`, `approved_revision_id` and `status: 'approved'`.
Don't add a separate "approved" state between pending and live.

**A page or layout is published as a whole, so only those two have a status.**
Don't show one on blocks; the approve route also refuses a block on its own.

`getDisplayStatus(entry)` → one of:
- **P** Published - live, with nothing newer waiting
- **M** Modified - live, but `unpublished_changes` is true
- **U** Unpublished - never approved (`approved_revision_id` is null)
- **D** Deleted - `deleted_at` set
- **S** Scheduled - an approved story whose publish date is still to come (`scheduled_for`, worked out by `parseEntry`)

With errors, **M** and **U** turn red and say how many ("Modified, 2 errors"), so never show the dot without the label or a name.

Whether there is something to publish is `canPublish(entry)`, not the letter.

- **The editor finds errors with the server's own `validation.js`** (`utils/validate.js`), so don't write the rules twice.
  Vite may only read the files outside of `editor/` that `fs.allow` in `vite.config.js` lists; add to it if `validation.js` imports another one.
- **Errors in a block show once it is left, not while it is being edited** (`useShownErrors`); a refused Publish shows them all.
  Dialogs that a block opens belong to it, because React passes their events on.
  So put `eventsFor` around anything new that shows errors, and count only what `shown` returns.
- **The open page's dot in the tree follows what its screen shows** (`openErrors` in `EditorLayout`), the others go by the server.

- **`unpublished_changes` is worked out by the server** (`parseEntry`), never stored: the entry or any of its blocks is `pending`.
  The editor sets it on the open entry when a block is saved, instead of refetching.
- **Blocks still have a `status` and revisions in the database.**
  They are how the live site keeps showing the approved content while drafts wait.
- **`approveEntry` on a page or layout approves its pending blocks** (found by `parent_id`), but not its child pages, which share that column.
- **A live layout renders its approved revision too** (`resolveLayout`), so editing one changes no live page until it is approved.

## Page URLs

- **A published page keeps its URL when renamed.**
  The slug follows the title only until the first approval, and only if it wasn't set by hand; after that it changes through "Edit URL" (`PageUrl.jsx`, a `PUT` with just `slug`).
- **`slug`, `path` and `parent_id` are the draft; `live_slug`, `live_path` and `live_parent_id` are what visitors get.**
  `publishUrl` (`models/pages.js`) copies them over on approval and moves the live pages below.
  Look up public pages by `live_path`; `asLive` puts the live values in the usual fields.
- **A slug is unique among the pages below the same page**, not across the site: `/law/contact` and `/engineering/contact` can both exist.
  So never look up a page by its slug alone; use its ID or path.
- **Deleting a page deletes all pages below it** (`pagesFrom`), live ones too, with their blocks and links.
  The request says how many the user was warned about (`?pagesBelow=3`), and the server answers 409 if there are others.
  It also answers 409 while a page that waits to move away is still live below.
- **Deleted pages can be restored** at `/deleted` (`models/deleted.js`), with all that went with them and as they were: what was live is live again.
  Everything deleted at once shares one `deleted_at`, which is how a restore finds it, so always use one timestamp for a delete.
  Restoring waits for a deleted page above, and for a page that took the URL.
- **Approving fails with a 409 (`LiveUrlError`) while another page is still live at the new URL**, and nothing is published.
- **There are no redirects yet**: after approval the old URL is a 404.

## Editing model

- Pages: the body is one document with one Save (Cmd+S); see "Page document".
  Publish saves first.
- Layouts: each block card saves itself (`PUT /editor/entries/block/:id`), and reordering saves the layout at once.
- The title, a page's layout and the settings column on layouts save on change.
- The live site renders **approved** revisions (`getApprovedFields`); preview
  renders drafts. Don't gate
  rendering on `status` alone.
  `getEntryByPath` and `listEntries(..., { published: true })` return approved `fields`, so an unapproved change to a page's `body` never reaches visitors.

## Page structure

A type's `placement` in its `schema.json` says where the live page puts its blocks (`renderBody` in `pipeline/page.js`).

- **`"banner"` (hero, split-hero): full width at the top**, but only as the first blocks of the body.
- **Everything else goes below it**, in the order of the body.
- **The section banner isn't one of those**: it goes above all of them, wherever it is in the body; see "Section banner".

A page's title is the `h1` at its top, above any banner, so no block needs to repeat it:

- **The page field `summary` is its description for search engines**, "Description" in "Page settings"; stories and people have the same field among their details.
- **`hasTitle` (`pipeline/title.js`) decides, for the site and the editor.**
  Without a choice, it shows unless a banner with an `h1` opens the page; the home page doesn't show it.
  The page field `showTitle` overrides that, and is unset until someone uses the switch in "Page settings".
- **A page that hides it still has it for screen readers** (`sr-only`), unless its content has an `h1`.
- **Stories and people have no such switch**; see `titleAbove`.

A page's sidebar is a second list of blocks, `sidebar`, apart from `body`:

- **`sidebarType` says what shows**: `menu` (the section navigation, then the page's own blocks), `content` (only its own blocks), `none`, or `inherit`.
  `none` only hides the blocks: `sidebar` keeps them, so never clear it.
- **`inherit` adds the page's own blocks below what the page above shows**, so what a whole section shares is edited once.
  Live pages use the approved sidebar of a published page only.
- **Empty means the layout decides**, with its own `sidebarType`; a layout without one means `inherit`.
  On the top level, where there is nothing to inherit, that is `menu`.
- **A sidebar that a page or layout picked keeps its column, also with nothing in it** (`chosen`).
  Without a choice, a page with nothing to show has the full width.
- **"Full width from here" is `fullWidth: true` on a row of `body`**: that row and all below it go under the sidebar (`renderColumns` in `pipeline/page.js`).
  The first one counts, and it changes nothing without a sidebar or with nothing above it.
  Only a composition field with `"fullWidthLine": true` offers it (the page's `body`).
- **`resolveSidebar` (`pipeline/sidebar.js`) is the only place that works this out.**
  The editor asks it through `GET /editor/pages/:id/sidebar` (`usePageSidebar`), which also says which layout the page really has; don't repeat the rules there.
- **A page with something in its side column, or in a section with a menu, also gets breadcrumbs**, built from the pages above it.
  The page field `breadcrumbs` overrides that for one page, and is unset until someone uses the switch in "Page settings".
  `hasBreadcrumbs` (`pipeline/sidebar.js`) decides, for the site and the editor; the home page never has them.

## Section banner

The block `section-banner` names a section at the top of its pages, and links to the parts of the page.

- **`"sectionBanner": true` in a schema makes a type one**, and `pipeline/sectionBanner.js` places and fills it.
- **With `showBelow` the pages below show it too**, each with its own links.
  Such a page adds a section banner without a title; the nearest page above with `showBelow` gives the rest.
- **Its title is a `<p>`**, or the `h1` if it is the same as the title of the page, which then doesn't show again (`hasTitle`).
- **The style `department` is for departments and programs** ("Banner for" in the editor; `centered` is "Section" there).
  Above a title that is the name of the department whose term leads to that page it prints "Department of" (`kickerOf`); the field `kicker` is only for other words.
  A page below always gets the `style` and `departmentMenu` of the banner it shares (`LOOK`), because its own block has the defaults.
- **Its menu of all departments comes from the data** (`pipeline/departmentMenu.js`): the terms below a school, and the programs without a department.
  A program shows below the school whose page it is under.
  Top terms with nothing below them are offices, and stay out.
- **The `department-header` has a higher `z` than the banner**, so that its dropdowns open over it.
- **The editor says where a banner comes from** ("Banner from ..." in `PageDetails`), from the same request as the sidebar.

## Links to headings

- **A link goes by the block and the text of the heading, and finds it again after it was moved or renamed** (`findHeading`).
  The ID in the HTML is only worked out while rendering (`pipeline/headingIds.js`), so never store one.
- **A heading that is gone is an error**, also in a block that is live already (`brokenHeadingLinks`), because deleting a heading breaks a link that nobody touched.
- **`usePageDocument` saves blocks with such links last**, because the block with the heading may not have an ID before that.

## Departments

A department's site, such as Admission, has a header, menu and footer of its own.

- **All departments share one layout**, with a `department-header` block and a `site-footer` with `useDepartment`.
  Don't make a layout for each.
- **What differs is in the page fields `department...`** of the department's main page, so it has drafts and goes live on approval.
  `buildDepartment` (`pipeline/department.js`) reads them; blocks get them from `context.loadDepartment()`.
- **A page uses the details of the nearest page, itself or above, with `departmentStart`**, else those of the page that picked the layout (`departmentOwner`).
  A page that picks another layout takes the pages below it along.
- **So don't set `layout` on a page that should follow the one above.**
  `findLayout` also says which page picked it, for the page settings.
- **Top items of the menu are picked; dropdowns come from the page tree** (`childrenOf`), without `hideFromMenu`.
- **A layout is one for departments if a block's type has `"department": true`** in its schema.
- **The details have their own screen**, `/pages/:id/department`: `CompositionEditor` with `part="department"`.
  It has no document, so `documentRef` is empty there.
- **The dropdowns are `<details>` that CSS opens for the mouse**; `component.js` only closes them.

## Section navigation and page tree

**The editor calls it "section navigation"; the code and stored fields say `sectionMenu`, `hideFromMenu` and `menuLabel`.**

A sidebar of the type `menu` starts with the section's menu, which `pipeline/sectionMenu.js` builds from the page tree on every request.
Nobody types it, so don't add a block for it.

- **`sectionMenu` on a page makes it the root of a menu.**
  A page shows the menu of the nearest root, itself or above.
- **`menuLabel` is also a page's name in the breadcrumbs of the pages below it.**
- **Only the branch of the open page is open.**
  `hideFromMenu` leaves out a page and all below it; on such a page, the pages above it are still marked as its branch.
- **These settings and `menuLabel` are page fields**, so they go live on approval.
- **The order doesn't: `position` has no draft**, so a new order is live at once, and only roles that can approve may change it.
  `PUT /editor/tree/order` takes all children of one page and answers 409 when they aren't the current ones.
- **Links to other places are entries of the type `link`** in the same tree, edited at `/links/:id`.
  They have no slug or path, and are approved on their own.
- **Load the tree with `GET /editor/tree`** (`listTree`), not `listEntries`, which stops at 50.
- **For visitors, use `childrenOf(id, 'live')`**: it goes by `live_parent_id`, so a page that waits to move is listed where it still is.
- **Migrations run with foreign keys off**, because 0007 makes the `entries` table anew.
  `initDatabase` checks all references after each one.

## Stories, people, policies and programs (records)

**The code calls them records.**
They are pages (`entry_type: 'page'`), so URLs, sidebars, preview, publishing and restoring are those of pages.

- **`"collection": true` in a page type's schema makes it one.**
  `entries.collection` then holds the type's name, and is null for ordinary pages.
- **They have a page above them, but aren't in the page tree or section navigation**, and nothing can be below them.
  Queries for the tree need `collection IS NULL`; those for deleting and moving a section must not have it.
- **`queryRecords` (`models/records.js`) is the only query for them**, on the site and in the editor.
  It reads `record_index` and `entry_terms`, which `indexRecord` fills on every save and approval, for the draft and for live.
- **Before its publish date a story is a 404 and in no list; after its end date it only leaves the lists.**
  `today()` goes by `site.timezone`, so never compare with the server's own date.
- **`"titleAbove": true` in a record type's schema puts the title above the breadcrumbs**, over both columns.
  `renderBody` prints it then, so the type's template must not.
- **`"private": true` on a field keeps it out of `/api/pages`.**
- **A person with `hasPage: false` shows in lists only** (`hasOwnPage` in `models/records.js`): their path is a 404, and `url` is null in what `queryRecords` gives templates, so check it before printing a link.
  People saved before this field have none, which means they have a page.
  `"pageOnly": true` in a schema marks the fields that the editor hides for them; what is in there is kept.
- **A section can have 16,000 of them.**
  Never load all children of a page, and check the query plan of anything that looks for them (`idx_entries_parent`, `idx_entries_live_parent`, `idx_entries_pending_blocks`).
  An `OR`, `CASE` or type condition can make SQLite read every page; the `+` in some queries is there to prevent that.
- **Their details are edited above the text** (`RecordFields`), and `useRecordFields` holds them until the same Save.
- **List blocks show `shared/record-list` with what `context.queryList` returns**, which also makes the page links: plain links with `?list=<block id>&page=2`.
- **Their section is picked in the page tree** (`SectionField`, `useSectionPicker`) and always shown with its whole path (`SectionPath`), because many departments have a page called "News".
  Every other `reference` to a `page`, such as the section of a list block, uses the same field (`ReferenceField`).
  It takes `pageMap` and searches in the browser (`utils/sectionTree.js`), so it needs no request.
- **`treeUrl(entry)` gives the editor's address** of a page, link or record.
- **Only a type with the field `sortName` is sorted by last name**; the others go by their title.
- **A policy has one area and any number of categories**, in two taxonomies, because a category such as "Health and Safety" goes across areas.
  Its dates are only shown: unlike a story's publish date, they don't hide it.
- **A `people-list` on a department's own pages leaves that department out** (`departmentOf` in its driver), by the path of the page (`context.pagePath`).
- **A story's own page never shows its summary**, which is for lists, search engines and shared links.
- **`photoPosition` says where a story's page shows its photo** (`right`, `top` or `none`), and the file never decides.
  It is never larger than its file: at the right it is a `float-photo`, whose `--float-share` is the most it takes of the width.
  The import reads it from the live site's `var pos` (`positionOf` in `scu/convert.js`), and whether it has a caption from `var imgCaption`.
- **A program is one subject, whether it is a major, a minor or both** (`offeredAs`).
  One without departments counts as interdisciplinary.
- **A person's `title` is only their name**; `prefix`, `suffix` and `classYear` are fields.
  `content-types/person/name.js` puts them together, for the page and for lists.
  Importers take a name apart with `splitName` (`import/names.js`), which leaves couples alone.
- **Stories of the news site (`newsSite` in `site.config.json`) are added as stories with an `externalUrl`** (`models/news.js`, `/editor/news`), at `/records/story/new`.
  `wordpress.js` only reads, and only from that site.
- **The news site decides their title, date, summary and photo** (`NEWS_FIELDS` in `models/newsCopies.js`).
  The summary is the line below the headline of its page (`readSummary`), because its API only has an automatic excerpt.
  `syncNews` writes those of stories that changed at each start and every hour, also into live and older revisions, so that nothing turns "Modified".
  The save route ignores changes to them (`keepNewsFields`).
  Such a story (`from_news`) has a form of its own, with only a section, departments and tags (`NEWS_FORM` in `RecordFields`), and no page (`hasOwnPage`).
  Any story whose `externalUrl` is on the news site becomes one, unless it has a text of its own, which would be out of reach.
  One such story has all its departments, so give a list of news the field `departments`, not `section`.
- **A story with an `externalUrl` and no text is on another site** (`isElsewhere` in `models/records.js`, `is_elsewhere` on the entry), and has no page either.
  The server works that out from what is saved, so that the form doesn't change while someone types a link.
  `externalFields` (`utils/externalStory.js`) has the fields of its form, for adding one (`useExternalStory`) and for editing it.
  With a text it is an ordinary story, whose page ends with the link.
- **`"listOnly": true` in a record type's schema means that none of them has a page**, as for programs (`hasOwnPage`).
  Lists and menus lead to a program's `link`, an ordinary page, because faculty, courses and news must be below it, and nothing can be below a record.
  So don't give programs a body, sidebar or `hasPage` again; `docs/stories-and-people.md` explains it to editors.
- **The filters of `program-list` only hide what is on the page already** (its `component.js`), so the list has no pages, and shows all without the script.
- **`"ownColumns": true` in a record type's schema lets its template place everything**: it gets `breadcrumbs` and `side` as HTML, and prints the title itself.
  Policies use it, for the box beside their title.
- **A policy's text has the heading sizes of any text beside a sidebar** (`.page-content`), and its card takes `text-side-title`.
  Don't give policies sizes of their own.
- **Every heading below the title gets an `id` from its text** (`pipeline/headingIds.js`), so that a table of contents can link to it.
  Changing a heading's text breaks links to it.

## Taxonomies and terms

- **`taxonomies.json` says which taxonomies there are; terms are in the database.**
  The code and schemas depend on the first, and editors change the second.
- **A `terms` field stores term IDs**, in order.
  With `"ordered": true`, the first one counts most.
- **Terms have no drafts**: renaming or merging one is live at once.
- **`mergeTerm` rewrites drafts, approved versions and history**, so that nothing turns "Modified".
- **`"linked": true` lets the terms of a taxonomy link to a page** (topics and departments).
  Set it only when a template prints that link, because the editor offers the field for it.
- **`"contact": true` gives the terms of a taxonomy an address, location, email and phone** (departments).
  `loadTerms` returns them, with the term's page as its `url` if it has one.
- **`addRole` says who may add terms**; changing them needs an editor.
- **Don't put a `terms` field inside a list**: `indexTerms` only reads the fields of the entry itself.

## Page document

A page's body, and in the same way its sidebar, is edited as one Tiptap document (`components/document/`, `hooks/usePageDocument.js`), Notion-style.
Storage is unchanged: `body` is still a list of block entries.

- **The sidebar has its own screen**, `/pages/:id/sidebar`: `CompositionEditor` with `part="sidebar"`, which passes `field="sidebar"` down to `usePageDocument`.
  It has no Publish or Delete, because those act on the whole page.
- **Going between a page and its sidebar saves first** (`saveAndGo`) instead of asking about unsaved changes.
- **What the sidebar gets from elsewhere is locked above its document** (`SidebarFixedParts`): the section navigation and inherited blocks.
- **`unpublished_sidebar`** is worked out by the server like `unpublished_changes`, and puts the dot on "Page settings" and next to "Edit".

- **Everything below the toolbar bar is the page's own content.**
  The path and "Page settings" sit under the title (`PageDetails`); the blocks the layout adds are shared between pages, so they are edited on the layout.
- **"Page settings" holds the layout, the sidebar (`SidebarSettings`) and the section navigation (`NavigationSettings`).**
  Only "Not in navigation" shows outside of it, worked out by `utils/navigation.js`, which must agree with `buildSectionMenu` on the server.
- **"Add subsection" adds a page or a link**: from the "+" in the page tree, or the ⋯ menu (`EntryActions`), which shows each role only what it may do.
  Both open `/pages/new?parent=...` (`NewEntry.jsx`), where the user picks which one.
- **It is only created once complete**, so cancelling leaves nothing behind and no URL says "new-page".
  `EditorLayout` holds its kind and title (`newEntry`), because the page tree shows them while they are typed.
- **The top level only takes pages there**, because links show in section navigation only.
- **Pages are ordered only by dragging them in the page tree**; links also have Move buttons on their own screen (`MoveButtons`).
- **The blank-line hint follows the cursor, as in Notion.**
  Blank lines elsewhere stay empty, even next to blocks; only empty headings and leads are always named (`StyleHints`).
  Tiptap's `showOnlyCurrent: false` would put the hint on every blank line.
- **Plain text is the page's text type.**
  `body.textType` in `content-types/page/schema.json` names it (`rich-text-section`); each stretch of text is one entry of that type.
  Every other type is an `embed` node that renders an `EntryCard`.
- **A text entry with a non-default setting stays a card** (`isPlainText`), because flowing text has nowhere to show it.
- **Alignment (left or centered) is a setting of a text section, `align`, never HTML** (`sectionAlign.js`).
  The toolbar aligns the section at the cursor, or only the selected paragraphs, which `readSections` then makes a section of their own.
  It doesn't turn text into a card, because the toolbar shows it.
- **A background belongs to the page, not to the block**: it is on the row in `body`, `{ row: [...], background: 'light' }`, with no key for none.
  `renderCompositionGrid` puts neighboring rows of one color in one `<div class="band bg-light">`.
  A new color goes in `pipeline/backgrounds.js`, `site.config.json`, `base.css`, `components.css` and each theme.
  `pipeline/backgrounds.js` has the colors, and `backgrounds` in `site.config.json` their names and what the editor shows; a test compares those with the theme.
- **Only a composition field with `"backgrounds": true` offers them** (the page's `body`), and never for a type with `"ownBackground": true`, such as `hero`.
- **`blockBackground.js` decides the color of what is new or moved** (`settle`): a block takes the color of the band it moves into and leaves it behind when it moves out.
  The editor shows a band as a bar at the side, because its real look is for the preview.
- **The full width line is a node of its own** (`fullWidthLine.js`), so it stays where it is when blocks move past it.
  It has no entry and is stored on the row below it, so a line with nothing below it isn't saved.
  Code that asks whether a node is a block must know it: use `isSolid` for what has no text to type in, and `EMBED` for blocks only.
- **A `RowHandle` can't have a `transform`**, or its menu ends up behind the text below.
- **`sectionKey` ties text to its entry.**
  It is a node attribute that never reaches the HTML.
  `readSections` splits the document by it, so untouched neighbours keep their own entries and don't turn "Modified".
- **Blocks have the same `RowHandle` as rows elsewhere** (see "Reordering rows"), with `native`, because Tiptap does the dragging here.
  A selected block (click its header) also moves with Alt+Up/Down and goes with Backspace.
  Layouts ask before removing, because they have no undo.
- **Text has the same dots, one row for each paragraph, heading, list and quote** (`TextRowHandle`, `useTextRow`).
  There is a single `RowHandle` for all of them, laid over the document beside the text that is pointed at, or else the one with the cursor, because dots inside the text would be edited with it.
  It does its own dragging, so that text only lands between rows and not inside a list or a block's field.
  Opening its menu, dragging it or pressing Escape in it selects the text as a whole, and then the keys for a selected block work too.
- **A move goes past one paragraph, heading, list or block** (`moveTarget`), not to the next block; blank lines don't count.
- **After Remove, `RemovedMessage` offers to undo it until the next edit**, because from then on undo would take back that edit instead.
- **Removing a section never deletes its entry.**
  It only leaves `body`; the live page still renders the entry until approval, and undo needs it.
  Layouts do the same (`useRemoveBlock`).
- **The document is built once per page and then owns the content.**
  Don't rebuild it from `blocks`, and call `onBlockSaved` before `onPageSaved`: an id missing from the `useCompositionBlocks` cache would trigger a refetch.
- **Tiptap reuses node views between blocks**, so card state must be keyed by the block or held in `usePageDocument` (as `collapsed` is).
- **The unsaved-changes prompt uses `useBlocker`**, which needs the data router in `App.jsx`.
  Tests that render `CompositionEditor` need `createMemoryRouter`.
- **Don't name two files the same apart from case** (`PageDocument.jsx`, `pageDocument.js`): macOS resolves both to one.

## Content fields

A field of the type `content` holds `[{ text: '<p>...</p>' }, { type: 'image', fields: {...} }]`.

- **Its blocks are no entries**: they have no ID, status or `parent_id`, and are saved, published and undone with the block that they are in.
  So nothing that looks blocks up by ID finds them.
- **It takes simple blocks only** (`canBeInContent`): no banners, no types with a background of their own, and none that hold blocks, content or terms.
- **Templates print it with `{{{renderContent body}}}`**, which also takes the HTML of a richText field, so `shared/accordion` works with both.
  Each block in it gets the ID of the outer one with a number, so that IDs on the page stay unique.
- **`"headingsBelow": "heading"` names the field with the heading above it.**
  The text then offers only the next two levels, and `withValue` moves its headings along when that one changes, so set fields of items and blocks through it.
- **Errors in it have paths such as `items.0.body.2.image`**, so `validateFields` needs `schemaOf` to find the schemas of its blocks.
- **It is edited like a page** (`ContentField`, `useContentDocument`).
  `useBlockDocument` is what both share: the slash menu, pasted tables, moving and removing.
  Only what concerns entries, alignment and backgrounds is in `usePageDocument`.
- **Its blocks are rows between two lines, not frames** (`flat` in `BlockCard`), because they are in a block already.
- **It is a document inside of a document**: `data-document` marks where the inner one begins, and `documentExtensions` leaves its events alone.
- **CSS rules that look for a block with `:has(.image)` or `:has(.buttons)` must leave out `.content-block *`**, or one inside of an accordion changes the space around it.

## Content type editor

Admins and developers create block types and edit all types at `/types` (`pages/TypeEditor.jsx`, `hooks/useTypeEditor.js`, `components/types/`).
Saving writes the files in `content-types/<name>/`, so the files stay the source of truth.

- **It only works locally.**
  The server accepts changes only with `CMS_EDIT_TYPES=1`, which only `npm run dev` sets.
  Everywhere else types are read-only: edit locally, commit, deploy.
- **`driver.js` is generated once and never edited in the browser**, because it is code the server runs.
- **A block shows up in the block picker only if a parent's `allowedTypes` lists it.**
  "Used in" on the Settings tab edits those lists in the parents' `schema.json`.
  It names places, not types (`page.body`, `page.sidebar`), because a page has two lists.
- **A saved field's key and type are fixed, and so is a type's name.**
  Stored content is found by them.
  A new field also can't reuse a key that stored content already holds: old plain text could become richText and render unsanitized.
- **`lockedFields` in `types/schemaRules.js` names the fields the code depends on.**
  Add to it when code starts relying on another field of page, layout or the page's text type.
- **Removing a field keeps its stored values.**
  The impact check warns first, counting only entries in the local database.
- **Saves send a `version`**, a hash of the files, so a stale save gets a 409 instead of overwriting a hand edit.
- **Schemas are written in one format** by `formatSchema`, and a test checks that the repo's schemas already match it.
  This keeps diffs small.
- **The draft is a list of fields with ids** (`utils/typeDraft.js`), not an object keyed by name, which couldn't hold a field that has no key yet.
- **A new type's template and AI guide follow its fields until edited by hand** (`utils/typeStarter.js`).
- **The Preview button shows one block with the unsaved type** (`TypePreviewPanel`, `POST /editor/types/:name/preview`, `pipeline/typePreview.js`).
  Only types with `entryType: "block"` have it.
  The form beside the fields is its content: `useTypeSample` holds it by field id, and nothing of it is saved.
- **Samples come from the fields' labels** (`utils/typeSample.js`), or from `sample` in the schema where a label can't work, such as a video's link.
  The site never reads `sample`.
- **That preview runs `component.js`, so its frame has no `allow-same-origin`** (`BlockFrame`).
  Never add it: the scripts could then use the editor's session.
  `/assets` sends `Access-Control-Allow-Origin: *`, because such a frame can't load fonts and scripts otherwise.
- **Each edit loads a new document in a second frame**, which `assets/js/preview-frame.js` scrolls to where the last one was.
- **Where types are read-only, the server previews only the saved type** and ignores the template it is sent.
- **`TYPE_ROLES` in `EditorLayout.jsx` mirrors `TYPE_EDITOR_ROLES` in `api/types.js`.**
  If you change one, change both.

## Accessible content types

**Every content type must meet WCAG 2.2 level AA.**
This covers its template and driver, its CSS in `assets/css/`, its `component.js`, and the content its schema lets editors enter.
Follow this whenever you create or change one; numbers are WCAG success criteria.

### Schema: don't let editors make it inaccessible

- **Use a `heading` field for headings**, never `text`, and offer only the `levels` that make sense where the block goes (1.3.1).
  `h1` is for the page's main headline; a list item's heading usually sits below the block's own.
- **Use an `image` field for images**: `renderImage` prints the alt text from the media library (1.1.1).
  Don't add an alt field, and don't ask for text inside images (1.4.5).
- **Make a link's or button's text `required`**, so none ends up without a name (2.4.4, 4.1.2).
- **Offer named styles, not free colors**, so every choice can be checked for contrast.
- **Video needs captions and audio description, audio needs a transcript** (1.2.1 to 1.2.5).
  Give them fields, so editors can't forget.

### Template: plain HTML first

- **Use the element that does the job**: `<a href>` to go somewhere, `<button type="button">` to do something, `<details>` to show and hide, `<ul>` for a set of items, `<nav>` with a label for navigation.
  Never a clickable `<div>`.
- **Add ARIA only where HTML has nothing for it**, and never let it repeat or contradict the visible text (4.1.2).
  A button whose label changes ("Expand all" / "Collapse all") gets no `aria-expanded`.
- **An `aria-label` on a control must contain its visible text** (2.5.3); better is to have none and let the text be the name.
- **Mark decoration as such**: `aria-hidden="true"` on signs and icons, `content: "+" / ""` in CSS.
  An icon that is the only content of a control needs a text name instead.
- **Render nothing for empty fields**: no empty headings, links or lists.
- **Keep the HTML in reading order**, and don't reorder it with CSS (1.3.2, 2.4.3).
- **Build ids from `context.meta.id`** in the driver, because a page can hold two blocks of the same type.
- **Form inputs need a visible `<label>`**, errors in text, and `autocomplete` for personal data (1.3.5, 3.3.1, 3.3.2).

### CSS

- **Contrast**: 4.5:1 for text, 3:1 for large text (24px, or 18.66px bold), and 3:1 for meaningful icons, control borders and focus outlines (1.4.3, 1.4.11).
  Check hover and focus too, on each of `.bg-light`, `.bg-fog-light`, `.bg-adobe-light`, `.bg-dark`, `.bg-brand` and `.bg-accent`; text over a photo needs a dark layer behind it.
- **Never show something by color alone** (1.4.1): links in running text stay underlined.
- **Never remove the focus outline** without a replacement, and check that `overflow: hidden` doesn't cut it off (2.4.7).
  Sticky elements must not cover what has focus (2.4.11).
- **Controls are at least 24 by 24 CSS pixels**, or spaced as if they were; links in a sentence are exempt (2.5.8).
- **Give text sizes and line heights in rem, not px**, or they ignore the font size set in the browser.
  Test that with Chrome's own setting; zooming in doesn't show it.
- **It works at 320px wide and at 200% text size** without cut-off text or sideways scrolling (1.4.4, 1.4.10).
  So don't give anything that holds text a fixed height.
- **Put motion behind `prefers-reduced-motion`**, and let visitors pause anything that moves by itself for over 5 seconds (2.2.2).

### Scripts

- **Everything works by keyboard**, in a sensible order and without traps (2.1.1, 2.1.2).
- **Anything done by dragging also works with a single click or tap** (2.5.7).
- **Content shown on hover also shows on focus**, stays while pointed at, and closes with Escape (1.4.13).
- **Don't move focus or change the page just because something got focus or input** (3.2.1, 3.2.2).
  A dialog takes focus when opened and gives it back when closed.
- **Announce changes that don't move focus**, such as "3 results", with `role="status"` (4.1.3).

### `AGENTS.md`: cover the content

Say what the code can't enforce, in the type's own terms: link text that makes sense by itself (not "Click here"), heading levels that don't skip, and no instructions like "the box on the right" (1.3.3).

### Check it before calling it done

Use a real browser if the session has one, and say what you couldn't check:

1. Use it with the keyboard only, and watch the focus outline.
2. Read the names and roles in Chrome's accessibility tree, not in the HTML.
3. Look at it at 320px wide, at 200% text size, and on each background it can sit on.
4. Measure the contrast of new color pairs instead of judging by eye.
5. Turn JavaScript off: the content must still be reachable.

Automated checkers miss many problems, so a clean report alone doesn't prove AA.
Fix problems you find in the type you are changing, and mention those you find in others.

## Media library

Images are uploaded at `/media` or from an image field, and stored once for the whole site.
An `image` field (`fields/ImageField.jsx`) holds the image's ID; templates print it with `{{{renderImage photo}}}`.

- **Files are in `data/media/<id>/`, rows in the `media` table.**
  Back up and restore the two together.
  All file access goes through `media/storage.js`, so a storage bucket would replace only that.
- **Files are public at `/uploads/`, also before a page using them is approved.**
  They never change once written and are cached for a year, so a changed image must be a new upload.
  `/media` is an editor screen, so don't serve files there: Vite would proxy the screen away.
- **The original upload is never kept.**
  `media/process.js` re-encodes it, because phone photos carry their location.
  GIFs are kept as they are.
- **SVG is refused on purpose**: it can hold scripts, and the files are public.
- **After a change to the copies in `media/process.js`, run `node server/src/cli/resize-media.js`**, or images that were uploaded before keep the old ones.
  It adds missing widths; `--again` makes all copies anew, for a change of quality.
- **Pages use the WebP copies, never the full-size file**, unless a copy in its own width would be larger.
- **Alt text belongs to the image, not the page.**
  It has no draft: saving it changes every live page at once.
- **An image in use can't be deleted.**
  `mediaUsage` walks up from the blocks that mention it to a page or layout, in drafts and approved revisions.
  A block that was removed from its page doesn't count.
- **The upload body is the file itself**, with its name in the `X-Filename` header, so no multipart parser is needed.
- **The limits and roles in `editor/src/utils/media.js` mirror the server's.**
  If you change one, change both.

## Docs

Each Markdown file in `docs/` is a note in the editor's Docs section, linked above "Log out".
Start it with a `# Title` line; `utils/docs.js` picks it up by itself.
The dev server doesn't notice a new file until it restarts or `utils/docs.js` is touched.
The files are built into the editor, so a deployed editor shows a changed note after its next build.
When you add or change a shortcut, update `docs/keyboard-shortcuts.md`.
The read-only banner on content types links to `docs/content-types.md`, so keep that file name.

## Side-by-side preview

The Preview button opens a live preview beside the page document (`components/preview/`), modelled on Payload.

- **It shows unsaved edits without storing them.**
  `usePagePreview` posts the document's `readDraft()` to `POST /preview/page/:id`, which renders the drafts over the saved page.
  `readDraft` and `save` share `pendingChange`, so the preview shows what a save would write.
- **Drafts are sanitized in that route**, because templates output richText unescaped.
  Pass unsaved blocks through `renderPage`'s `drafts` argument, never inside `body`: stored rows reach the live site.
- **New HTML is swapped into the open iframe**, not loaded, to keep the scroll position and avoid flashes.
  Browsers don't wait for stylesheets added that way, so `swapPage` hides the page until they load, and leaves unchanged ones alone.
  The iframe is sandboxed without scripts, so client-side block behavior (`component.js`) does not run there.
- **In the new-tab preview, links lead to other previews.**
  `linkToPreviews` (`pipeline/previewLinks.js`) points links to pages at `/preview/page/:id`, and makes the rest open in a new tab.
  In the panel, clicking a link does nothing.
- **Panel state lives in `EditorLayout`** (`usePreviewPanel`), so it survives moving between pages.
- **The row that holds the sticky panel must not shrink** (`flex-[1_0_auto]`), or the panel scrolls away with the page.
- **`--gutter`** is the side padding shared by the breadcrumb, title, action bar and content.
  `CompositionEditor` sets it, tighter while the preview is open.

## Reordering rows (dnd-kit v0.5)

Pages, layouts, list fields, content type fields and the page tree all reorder in the same way, modelled on Discord.
Dots appear beside the row that is pointed at: dragging them moves it, and clicking them opens a menu with Move up, Move down and Remove.

- **Use `SortableList`, `useSortableRow` and `RowHandle` for any new list**; don't add delete buttons or arrows to rows.
  The page document uses only `RowHandle`, because it has its own dragging.
- **`RowHandle` must be a direct child of an element with `data-row` and `relative`.**
  CSS in `index.css` shows the dots of the innermost row only, so a list inside a block works.
- **The dots sit outside of the row, in the padding beside it**, so no parent may clip them with `overflow-hidden`.
- **Dragging is never the only way** (WCAG 2.5.7): the menu and Alt+Up/Down (`moveByKey`) do the same.
  So dnd-kit's `KeyboardSensor` and `Accessibility` plugin are off: they take Enter and Space from the menu, and describe a way to drag that isn't there.
  `SortableList` announces each move itself.
- **Open rows stay open during a drag.**
  They can be very tall, so `nearestDropLine` goes by the drop line nearest to the pointer, not by the rows' centers.
  It measures the elements, because `droppable.shape` leaves out what is scrolled out of view.
- **In the page tree, only the open page's dots are a tab stop**, and the menu can't remove a page, because that takes the pages below along.

These packages (`@dnd-kit/react`, `/dom`, `/abstract`) have a different API from the classic v6 most docs describe:

- **Keep them on the same version**, or npm installs some of them twice.
- **An empty `<DragOverlay>` still registers as the feedback element**, so you would drag an invisible box.
  `DragGhost` fills it, with `height: 'auto'`, because dnd-kit gives it the size of the row.
- **We disable `OptimisticSortingPlugin`**, so the list doesn't reshuffle: the row stays where it was, faded, and `DropLine` shows the target.
  The new order is our own `arrayMove`, not the plugin's index.
- **Set `dropAnimation={null}`**, or the ghost flies back to where the row was.
- On layouts the list is the blocks **plus a slot sentinel** (`__slot__`); a reorder rebuilds both `composition` and `slotPosition`.
- **Check drag *feel* in a real browser** if the session has a browser tool, and say so if it doesn't.
  Layouts and the page tree save at once, so use a copy of the database.
  The math is in `utils/sorting.js`, with tests.

## Don't "fix" these (intentional)

- Synchronous bcrypt (above).
- Plain table names (`users`, `sessions`) — parameterized queries are the
  defense, not obscurity.
- `slotPosition` in schema rather than a `{ slot: true }` data row (we tried the
  marker row; it forced special-casing everywhere).
- JSON composition as the serialization format (no XML/DSL intermediary).

## Deferred (not bugs, out of scope for now)

Real-time multi-user sync
(manual refresh for now), RSS and a public API for stories and people, the phonebook sync, redirects from old page URLs, tree-scoped permissions, API tokens, password reset,
image folders, cropping and replacing, revision-history UI, user-management UI (CLI for now),
AI generation (Phase 4).
