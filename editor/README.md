# Biscuit Editor

The React-based editing UI for Biscuit, an AI-first headless CMS. Editors log in, navigate the page tree, build pages from blocks, and approve them for publishing — all from the browser.

## Stack

- **React + Vite** — SPA, dev server with hot reload
- **React Router** — client-side routing
- **Tailwind CSS v4** — styling with SCU brand tokens
- Talks to the Express backend over a dev proxy (`/auth`, `/editor`, `/preview`, `/api`, `/assets`)

## Getting started

The editor runs alongside the backend. You need two terminals.

```bash
# Terminal 1 — backend (Express on :3000)
cd server
npm run dev

# Terminal 2 — editor (Vite on :5173)
cd editor
npm run dev
```

Then open http://localhost:5173.

If the database is empty, create an admin and seed some content first:

```bash
node server/src/seed.js            # sample pages, blocks, layout
node server/src/cli/create-admin.js  # prompts for email + password
```

Log in with the admin account.

## How it's organized

```
src/
├── App.jsx                 # routes
├── main.jsx                # React root
├── contexts/
│   └── AuthContext.jsx     # login/logout, current user
├── hooks/
│   ├── useApi.js           # fetch wrapper (auth, JSON, 401 handling)
│   ├── usePageTree.js      # Miller column state + navigation
│   ├── usePageEntry.js     # fetch a single page
│   ├── usePageBlocks.js    # resolve a page's body blocks
│   ├── useLayout.js        # resolve a page's layout blocks
│   ├── useContentTypes.js  # content type schemas (by id / by name)
│   ├── useAddBlock.js      # create a block + add to composition
│   └── useApprove.js       # approve a page (cascades to blocks)
├── pages/
│   ├── LoginPage.jsx
│   ├── EditorLayout.jsx    # sidebar + content shell
│   ├── PagesSection.jsx    # breadcrumb + Miller columns + editor
│   └── PageEditor.jsx      # the editing surface for one page
└── components/
    ├── page-tree/          # MillerColumns, MillerItem, Breadcrumb
    ├── blocks/             # BlockCard, EntryCard, BlockPicker
    ├── fields/             # field controls + FieldRenderer
    ├── CompositionCanvas.jsx
    ├── PageHeader.jsx
    ├── ApprovalBar.jsx
    ├── StatusBadge.jsx
    └── Sidebar.jsx
```

## Core concepts

**Page tree (Miller columns).** Pages are navigated with two columns: clicking a parent opens its children to the right; going deeper shifts columns left and tracks the path in the breadcrumb. URLs use entry IDs (`/pages/ent_…`), which are stable through renames.

**Composition canvas.** A page is edited as a stack of cards: the Page card (its own fields like title and layout), the layout's blocks (marked with a layout icon), and the page's body blocks. Each card renders its content type's schema fields through `FieldRenderer`. New blocks are added via the block picker.

**Fields.** `FieldRenderer` dispatches on the field's schema type to the matching control: text, longText/richText (textarea), number, boolean (toggle), enum (dropdown), date, reference (entry dropdown), and list (repeating items with add/remove/reorder).

**Status.** Every entry shows one of four states derived from its revisions: **P** Published, **M** Modified (live version exists but newer edits pending), **U** Unpublished (never approved), **D** Deleted.

**Saving vs. approving.** Editing a field and clicking *Save* writes a draft revision — the live site is unaffected. *Approve* (the sticky bottom bar) publishes the page and cascades to all its pending blocks, making them live.

## Preview vs. live

- **Preview** shows the page beside the editor and updates as you type, before you save.
  Its toolbar switches between screen sizes and opens the last saved draft in a new tab.
  On narrow windows, the button opens that tab instead.
- **Live** is the public path (e.g. http://localhost:3000/about) — the last *approved* version, what visitors see.