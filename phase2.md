# Phase 3 Implementation Plan

**Goal:** An editor can log in, navigate the page tree, build pages from blocks in a grid, and publish them — all from a React UI, without touching curl or the terminal.

**Done when:** A non-developer can log in, create a page, add hero and accordion blocks in a 12-column grid, approve the page, and see it live at its public URL.

---

## Phase 3a: Auth & Sessions

### Step 1: Database migration

Add users, sessions, and user_scopes tables.

**File to create:**
- `server/src/db/migrations/002-auth.sql`

**Tables** (from 09-auth-and-permissions.md):

```sql
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'contributor',
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT NOT NULL DEFAULT (datetime('now')),
  deactivated_at TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL REFERENCES users(id),
  expires_at    TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS user_scopes (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL REFERENCES users(id),
  page_id       TEXT NOT NULL REFERENCES entries(id),
  UNIQUE(user_id, page_id)
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_user_scopes_user ON user_scopes(user_id);
```

**Verify:** Server starts with new tables. `SELECT name FROM sqlite_master WHERE type='table'` includes `users`, `sessions`, `user_scopes`.

---

### Step 2: User model

CRUD for users with bcrypt password hashing.

**File to create:**
- `server/src/models/users.js`

**Dependencies to add:**
```
npm install bcrypt --save
```

**Exports:**
- `createUser({ email, password, name, role })` → hashes password (bcrypt, cost 12), inserts user, returns user without password_hash
- `getUserById(id)` → returns user without password_hash
- `getUserByEmail(email)` → returns user including password_hash (for login verification)
- `verifyPassword(plaintext, hash)` → boolean
- `listUsers()` → returns all active users without password_hash
- `updateUser(id, { name, email, role })` → updates user
- `deactivateUser(id)` → sets deactivated_at

**Key details:**
- Never return `password_hash` in user objects (strip it in every read function)
- `role` must be one of: `admin`, `developer`, `editor`, `contributor`, `viewer`
- `createUser` validates role and rejects invalid values

**Verify:** Create a user with `createUser({ email: 'admin@test.com', password: 'password123', name: 'Admin', role: 'admin' })`. Verify `verifyPassword('password123', user.password_hash)` returns true. Verify the returned user object has no `password_hash` field.

---

### Step 3: Session model + auth middleware

Session CRUD and Express middleware that validates session cookies on every editor request.

**Files to create:**
- `server/src/models/sessions.js`
- `server/src/middleware/auth.js`

**`sessions.js` exports** (from 09-auth-and-permissions.md — Session management):
- `createSession(userId)` → inserts session with 24h expiry, returns `{ id, expiresAt }`
- `getSession(sessionId)` → returns session + user if not expired, null otherwise
- `destroySession(sessionId)` → deletes the session row
- `destroyUserSessions(userId)` → deletes all sessions for a user
- `cleanExpiredSessions()` → deletes all rows where `expires_at < now`

Session duration: 24 hours sliding expiry, 7-day hard maximum. On every valid request, extend `expires_at` by 24h (but never past 7 days from `created_at`).

**`auth.js` exports:**
- `requireAuth` — middleware that reads session ID from cookie, validates via `getSession`, attaches `req.user`, returns 401 if invalid
- `requireRole(...roles)` — middleware factory that checks `req.user.role` against allowed roles, returns 403 if not permitted

```javascript
export function requireAuth(req, res, next) {
  const sessionId = req.cookies?.session;
  if (!sessionId) return res.status(401).json({ error: 'Not authenticated' });

  const session = getSession(sessionId);
  if (!session) return res.status(401).json({ error: 'Session expired' });

  req.user = session.user;
  // Extend sliding expiry
  extendSession(sessionId);
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}
```

**Dependencies to add:**
```
npm install cookie-parser --save
```

Mount `cookieParser()` in `server.js`.

**Verify:** Create a user + session manually. Set the session cookie in a curl request to `/editor/entries/hero`. Verify the request succeeds. Remove the cookie — verify 401. Use an expired session — verify 401.

---

### Step 4: Auth API routes

Login, logout, and "who am I" endpoints.

**File to create:**
- `server/src/api/auth.js`

**Routes:**

`POST /auth/login` — authenticate with email + password:
```json
{ "email": "admin@test.com", "password": "password123" }
```
- Look up user by email
- Verify password with bcrypt
- Create session
- Set HTTP-only cookie: `session=<sessionId>; HttpOnly; SameSite=Strict; Path=/`
- Return `{ user: { id, email, name, role } }`
- 401 if credentials invalid (generic message — don't reveal which field was wrong)

`POST /auth/logout` — destroy current session:
- Read session ID from cookie
- Call `destroySession(sessionId)`
- Clear the cookie
- Return 200

`GET /auth/me` — return current user:
- Requires auth middleware
- Return `{ user: { id, email, name, role } }`

**Mount** in `server.js` before editor routes. Auth routes don't require `requireAuth` (login and me-check need to work without/with auth respectively).

**Verify:**
```bash
# Login
curl -c cookies.txt -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@test.com","password":"password123"}'

# Check session
curl -b cookies.txt http://localhost:3000/auth/me

# Logout
curl -b cookies.txt -X POST http://localhost:3000/auth/logout
```

---

### Step 5: Protect editor routes + first-run setup

Apply `requireAuth` to all editor routes. Add a first-run admin creation flow.

**Changes:**
- In `server.js`: apply `requireAuth` middleware to `/editor` route group
- Keep `/auth/login` unprotected
- Keep `/preview` and public routes unprotected
- Keep `/api/pages` (public API) unprotected

**First-run setup** — CLI command to create the initial admin:

**File to create:**
- `server/src/cli/create-admin.js`

```bash
# Usage
node server/src/cli/create-admin.js
```

Prompts for email, name, password. Creates an admin user. Only works when zero users exist (safety check).

Alternatively, auto-detect on first login: if no users exist, the login page shows a "Create admin account" form instead.

**Verify:** Start server with empty DB. Hit `/editor/entries/hero` without auth — get 401. Run create-admin, login, retry — get 200.

---

## Phase 3b: Editor UI

### Step 6: Editor scaffolding

Set up the React + Vite app in `editor/`.

**Files to create:**
- `editor/package.json` (react, react-dom, react-router-dom, vite, @vitejs/plugin-react)
- `editor/vite.config.js` (dev server proxy to Express backend)
- `editor/index.html`
- `editor/src/main.jsx` (React root)
- `editor/src/App.jsx` (router shell)

**Vite dev proxy** — proxy API requests to the Express server:
```javascript
// vite.config.js
export default defineConfig({
  server: {
    proxy: {
      '/auth': 'http://localhost:3000',
      '/editor': 'http://localhost:3000',
      '/preview': 'http://localhost:3000',
      '/api': 'http://localhost:3000',
    }
  }
});
```

**Dev workflow:** two terminals. `npm run dev` in `server/` (Express on :3000) and `npm run dev` in `editor/` (Vite on :5173). The editor SPA loads from Vite and proxies API calls to Express.

**Production:** `npm run build` in `editor/` outputs to `server/editor-dist/`. Express serves it at `/admin` as static files.

**Verify:** `cd editor && npm run dev` → browser at localhost:5173 shows a blank React app. Clicking around routes works. API calls proxy to Express (check network tab).

---

### Step 7: Auth screens

Login page and auth context for the React app.

**Files to create:**
- `editor/src/contexts/AuthContext.jsx` — auth state (user, login, logout), wraps the app
- `editor/src/pages/LoginPage.jsx` — email + password form, calls `POST /auth/login`
- `editor/src/components/ProtectedRoute.jsx` — redirects to login if not authenticated

**Auth flow:**
1. App mounts → calls `GET /auth/me`
2. If 401 → show LoginPage
3. If 200 → store user in context, show the editor
4. Login form → `POST /auth/login` → on success, store user, redirect to editor
5. Logout → `POST /auth/logout` → clear context, redirect to login

**Verify:** Open the editor. See the login page. Log in with the admin account. See the editor shell. Refresh — still logged in (session cookie persists). Click logout — back to login.

---

### Step 8: Layout shell + routing

The main editor layout: sidebar tabs, Miller columns, and main content area.

**Files to create:**
- `editor/src/pages/EditorLayout.jsx` — the shell with sidebar + content area
- `editor/src/components/Sidebar.jsx` — section tabs (Pages, Layouts, Settings)
- `editor/src/hooks/useApi.js` — fetch wrapper that handles auth errors (401 → redirect to login)

**Routes:**
```
/admin              → redirect to /admin/pages
/admin/pages        → pages section (Miller columns + page editor)
/admin/pages/:id    → page editor for a specific page
/admin/layouts      → layout list
/admin/layouts/:id  → layout editor
/admin/settings     → settings panel
```

**Verify:** After login, see the sidebar with Pages, Layouts, Settings tabs. Clicking each tab navigates to the right route. The main area is empty (placeholder) until the next steps.

---

### Step 9: Page navigation (Miller columns)

Implement the Miller columns navigation from the interactive demo.

**Files to create:**
- `editor/src/components/MillerColumns.jsx` — the column navigation component
- `editor/src/components/MillerColumn.jsx` — a single column

**Data fetching:**
- `GET /editor/entries/page` → list all page entries (the API already returns these)
- Build the tree client-side from `parent_id` relationships
- Or add a dedicated `GET /editor/pages/tree` endpoint that returns pages pre-structured as a tree

**Behavior** (from the demo):
- Max 2 visible columns
- Click page name → opens page editor (navigates to `/admin/pages/:id`)
- Click `→` → expands children into second column, auto-selects first child
- Breadcrumb above columns for collapsed ancestors
- Breadcrumb click jumps back to that level

**Verify:** Create several pages with parent-child relationships via the API (or seed script). Open the editor. See the page tree in Miller columns. Click through the hierarchy. Verify the URL updates. Refresh — the correct page loads.

---

### Step 10: Page editor

The main editing surface for a page entry.

**Files to create:**
- `editor/src/pages/PageEditor.jsx` — the full page editing view
- `editor/src/components/PageMeta.jsx` — title, slug, layout picker, status badge

**Sections:**
1. **Header bar** — breadcrumbs, status badge (pending/approved), slug display
2. **Page meta** — title input, layout selector (dropdown of layout entries), parent selector
3. **Composition canvas** — see Step 11
4. **Actions bar** — Save page (saves composition changes), Approve, Deactivate

**Data fetching:**
- `GET /editor/entries/page/:id` → page entry with parsed fields
- `GET /editor/entries/layout` → list layouts for the dropdown
- `PUT /editor/entries/page/:id` → save changes
- `POST /editor/entries/page/:id/approve` → approve

**Verify:** Navigate to a page in the Miller columns. See the page editor with title, layout dropdown, and status badge. Edit the title, save. Verify the entry updates in the DB. Approve — verify status changes.

---

### Step 11: Composition canvas

The 12-column grid where editors add, remove, reorder, and edit blocks.

**Files to create:**
- `editor/src/components/CompositionCanvas.jsx` — the grid container
- `editor/src/components/BlockCard.jsx` — a single block in the grid

**Rendering the grid:**
- Read `fields.body` from the page entry (array of rows with `{blockId, span}`)
- For each block ID, fetch the block entry: `GET /editor/entries/:type/:id`
- Render blocks as cards in a CSS grid (`grid-template-columns: repeat(12, 1fr)`)
- Each card shows: block type icon + label, collapse/expand toggle, fields when expanded

**Block actions:**
- **Reorder** — drag handle on each block. On drop, update the composition array and save the page.
  - *V1 alternative:* move up/down buttons instead of drag-and-drop (simpler to implement)
- **Resize** — column span selector (dropdown: 1–12). On change, update the cell's span and save the page.
- **Remove** — delete button with confirmation. Removes the block ID from the composition and soft-deletes the block entry.
- **Add block** — "+ Add block" button opens the block picker (Step 13)

**Saving behavior** (from 08-storage.md):
- Editing a block's fields → save just that block entry (per-block save)
- Changing the composition (add/remove/reorder/resize) → save the page entry (composition is a page field)

**Verify:** Open a page with blocks. See blocks in the grid. Expand a block — see its fields. Move a block up — composition updates. Change a span — grid reflows. Remove a block — it disappears.

---

### Step 12: Field controls

Render each schema field type as the appropriate form control.

**Files to create:**
- `editor/src/components/fields/TextField.jsx`
- `editor/src/components/fields/NumberField.jsx`
- `editor/src/components/fields/BooleanField.jsx`
- `editor/src/components/fields/EnumField.jsx`
- `editor/src/components/fields/DateField.jsx`
- `editor/src/components/fields/RichTextField.jsx`
- `editor/src/components/fields/ReferenceField.jsx`
- `editor/src/components/fields/FieldRenderer.jsx` — dispatches to the right control based on field type

**Field controls** (from 05-editor-ux.md):

| Field type | Control | Notes |
|---|---|---|
| `text` | `<input type="text">` | Shows `maxLength` counter if set |
| `longText` | `<textarea>` | Auto-expanding height |
| `number` | `<input type="number">` | Shows min/max if set |
| `boolean` | Toggle switch | |
| `enum` | `<select>` dropdown | Uses `labels` for display names |
| `date` | `<input type="date">` | |
| `reference` | Searchable select | Fetches entries of the `to` type |
| `richText` | Textarea for V1 | Full rich text editor (Tiptap) in Phase 5 |

**Each field shows:**
- Label (from schema)
- Help text (from schema `description`)
- Validation error (inline, after save attempt)

**`FieldRenderer`** reads the field's schema definition, picks the right component, and passes the value + onChange handler.

**Verify:** Open a block with various field types. See the correct controls for each. Edit values, save. Verify the entry updates correctly.

---

### Step 13: Block picker

Modal for adding new blocks to the composition.

**Files to create:**
- `editor/src/components/BlockPicker.jsx`

**Behavior** (from 05-editor-ux.md):
- Opens when editor clicks "+ Add block"
- Lists block content types allowed in this composition (per `allowedTypes` in the page/container schema)
- Each option shows: icon, label, description (from schema)
- Clicking a type:
  1. Creates a new block entry: `POST /editor/entries/:blockType`
  2. Adds the block ID to the page's composition at the chosen position
  3. Saves the page entry
  4. Expands the new block for editing

**Data:**
- `GET /editor/types` → list all content types with schemas. Filter by `allowedTypes`.

**Verify:** Click "+ Add block" on a page. See the available block types. Click "Hero" → a new hero block appears in the grid with empty fields.

---

### Step 14: Layout editor

Similar to the page editor, but for layout entries.

**Files to create:**
- `editor/src/pages/LayoutEditor.jsx`
- `editor/src/pages/LayoutList.jsx`

**Differences from page editor:**
- No parent selector (layouts aren't hierarchical)
- Composition field has a `slotPosition` indicator — a visual marker showing "Page content inserted here"
- `isDefault` toggle
- Shows usage count (how many pages reference this layout)

**Verify:** Navigate to Layouts tab. See the layout list. Click a layout. See its blocks with the slot marker. Edit a block, save. Verify the change affects all pages using this layout.

---

## Phase 3c: Approval Workflow

### Step 15: Status indicators + approval flow

Add status badges and approve/reject actions throughout the editor.

**UI additions:**
- **Status badge** on every page in Miller columns (colored dot: green=approved, yellow=pending, gray=inactive)
- **Status badge** on every block card in the composition canvas
- **Approve button** in page editor header (visible to Editor+ roles)
- **"Pending" queue** — a filtered view in the Pages section showing all pending entries across the site

**Approval flow:**
1. Contributor edits a block and saves → block status is `pending`
2. Contributor clicks "Submit page for review" → page status set to `pending`
3. Editor sees the pending page in their queue
4. Editor reviews the page (preview shows current + pending blocks)
5. Editor clicks "Approve" → sets page + all its pending blocks to `approved`
6. Page appears on the public site

**Role enforcement:**
- Contributors: see "Submit for review" instead of "Approve"
- Editors: see "Approve" and "Reject" buttons
- Admins: see everything

**Verify:** Log in as contributor. Edit a page. See "Submit for review" (not "Approve"). Submit. Log in as editor. See the pending page in the queue. Approve it. Verify it appears on the public site.

---

### Step 16: Integration test

End-to-end test of the full Phase 3 flow.

1. Start server with empty DB
2. Create admin via CLI
3. Open editor in browser → see login page
4. Log in as admin → see the editor shell with Miller columns
5. Navigate to a page → see the composition canvas
6. Add a hero block → fill in headline → save the block
7. Add an accordion block → fill in items → save
8. Resize the accordion to span 6, add another block at span 6
9. Approve the page
10. Visit the public URL → see the rendered page with all blocks
11. Create a contributor user from Settings
12. Log in as contributor → verify limited permissions (no approve button)
13. Edit a block, submit for review
14. Log in as admin → approve the pending change

---

## What's NOT in Phase 3

Deliberately deferred:

- **Rich text editor (Tiptap)** — use textarea for richText fields in V1. Phase 5.
- **Drag-and-drop reordering** — use move up/down buttons. Drag-and-drop is Phase 5 polish.
- **Tree-scoped permissions** — all editors see the full tree. Scoping is post-MVP.
- **API tokens** — programmatic access is post-MVP.
- **Password reset flow** — admins reset passwords manually for V1.
- **Media upload UI** — use text URL fields for images. Full media manager is Phase 5.
- **Revision history UI** — backend stores revisions; UI to browse/compare/restore is Phase 5.
- **perPage overrides on layout blocks** — Phase 5.
- **AI integration** — Phase 4.
- **User management UI** — admin creates users via CLI for V1. Settings panel user manager is Phase 5.
- **Have I Been Pwned check** — post-MVP.
- **Session revocation UI** — post-MVP.

---

## What Phase 3 adds to the server

Phase 3 isn't just the React app — it also adds backend pieces:

| New server file | Purpose |
|---|---|
| `migrations/002-auth.sql` | users, sessions, user_scopes tables |
| `models/users.js` | User CRUD + bcrypt |
| `models/sessions.js` | Session CRUD + expiry |
| `middleware/auth.js` | requireAuth, requireRole |
| `api/auth.js` | login, logout, me endpoints |
| `cli/create-admin.js` | First-run admin setup |

| Modified server file | Change |
|---|---|
| `server.js` | Mount auth routes, cookie-parser, protect editor routes |
| `api/editor.js` | Add requireAuth middleware |

---

## Future phases after Phase 3

| Phase | What | Status after |
|-------|------|-------------|
| ~~1~~ | ~~Block pipeline~~ | ✅ |
| ~~2~~ | ~~Pages + Composition~~ | ✅ |
| ~~3~~ | ~~Auth + Editor UI~~ | Editors can build and publish pages from a browser |
| **4** | **AI Integration** | Claude writes content guided by AGENTS.md |
| 5 | Polish | Localization, Tailwind, rich text, drag-drop, media, static builds |