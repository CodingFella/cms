---
name: e2e-testing
description: End-to-end test the Biscuit CMS from a real user's perspective - reset and seed the database, boot the Express server, verify rendered pages and auth/role behavior with curl, and shut down cleanly. Use this whenever you need to verify a change actually works in the running app (not just unit tests), reproduce a bug the way an end user would hit it, check public pages render, test login/session/role behavior over HTTP, or before declaring any server-side or rendering change done. Also use it when the app behaves stale or "changes don't apply" - it covers the stale-server-on-:3000 trap.
---

# E2E testing the Biscuit CMS

Verify changes by driving the real server over HTTP, the way a visitor or
editor would. Unit tests (`cd server && npx vitest run`) boot the app
in-process and are the fast first check, but only a real boot catches broken
run scripts, stale processes, static assets, and seed problems.

Every server-side behavior below is verifiable with curl.
For the editor SPA (Vite, :5173), use a browser tool if the session has one.
Without one, verify by lint, `npm test`, `npm run build` and code reading, and say the UI was not checked in a browser.

## 0. Kill stale servers FIRST

`npm run dev` uses `node --watch`, which spawns a child `node src/index.js`.
Killing the parent leaves the child serving OLD code on :3000 - your change
will look broken when it isn't, and a new boot dies with EADDRINUSE while
logging only `Completed running 'src/index.js'`.

```bash
pkill -f "src/index.js"   # matches parent and child
sleep 1
lsof -nP -iTCP:3000 -sTCP:LISTEN   # must print nothing
```

If something still holds the port, `kill` the printed PID. Never skip this
check - a stale server invalidates every result that follows.

## 1. Reset + seed

```bash
node server/src/seed.js
```

Destructive: wipes `data/cms.db` (and its `-wal`/`-shm` sidecars - required,
or the next boot fails with `SQLITE_IOERR_SHORT_READ`) and seeds the layout,
Home (served at `/`), About, About/Team, and the Miller-columns page tree.

Seeding does not create users. The `create-admin` CLI is interactive and only
works with zero users, so for E2E create one directly:

```bash
cd server && node --input-type=module -e "
const { initDatabase } = await import('./src/db/index.js');
initDatabase('../data/cms.db');
const { createUser } = await import('./src/models/users.js');
createUser({ email: 'admin@e2e.test', password: 'password123', name: 'E2E Admin', role: 'admin' });
"
```

Vary `role:` (`admin`, `developer`, `editor`, `contributor`, `viewer`) to test
role gates: create/update need contributor+, approve/delete need editor+.

## 2. Boot and wait

Run the server in the background so the session isn't blocked.
Replace `<scratchpad-dir>` below with the session's scratchpad path; it is not a shell variable.

```bash
cd server && npm run dev > "<scratchpad-dir>/server.log" 2>&1 &
for i in $(seq 1 20); do
  s=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/); [ "$s" = "200" ] && break; sleep 0.5
done
```

If the wait loop never reaches 200, read `server.log` before anything else -
boot errors (missing module, EADDRINUSE, bad migration) land there.

## 3. Verify like a user

**Public pages** - assert on content, not just status codes:

```bash
curl -s http://localhost:3000/ | grep -o '<title>[^<]*</title>'
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/about
```

**Auth + editor API** - login sets an httpOnly session cookie:

```bash
curl -s -c "<scratchpad-dir>/cookies.txt" -X POST http://localhost:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@e2e.test","password":"password123"}'
curl -s -b "<scratchpad-dir>/cookies.txt" http://localhost:3000/editor/entries/page
```

Expected failure modes are part of the test: no cookie on `/editor/*` → 401;
wrong role on a mutation → 403; deleting a referenced layout → 409; bad
credentials → 401 with a generic message.

**Preview** (needs a session cookie, 401 without): `GET /preview/page/:id` renders
drafts; the live site renders only approved revisions. A change that shows in
preview but not live usually means the entry was never approved - that's
correct behavior, not a bug.

**Editor SPA** (when the change touches `editor/`):

```bash
cd editor && npx eslint . && npm test && npm run build
```

## 4. Clean up

Always shut down and confirm the port is free, or the next session inherits
the stale-server trap:

```bash
pkill -f "src/index.js"; sleep 1
lsof -nP -iTCP:3000 -sTCP:LISTEN | wc -l   # expect 0
```

## Rules of thumb

- Assert on rendered content (a headline, a `<title>`), not only HTTP 200 - a
  200 with the wrong page is the failure this skill exists to catch.
- Test the negative path of whatever you changed (the 401/403/409/422), not
  just the happy path.
- After E2E, run the unit suite too: `cd server && npx vitest run`. Green
  tests + a verified live flow is the definition of done here.
- Be picky about anything that looks off along the way (wrong status text,
  layout not applied, missing CSS at `/assets/css/build/site.css`) - report it even
  if unrelated to the change under test.
