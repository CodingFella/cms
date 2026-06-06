// src/index.js
// Boot up file — starts the CMS in order:
//   1. Config  →  2. Database  →  3. Content types  →  4. Handlebars  →  5. Express

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Handlebars from 'handlebars';

import { initDatabase } from './db/index.js';
import { loadAllTypes } from './types/loader.js';
import { createApp } from './server.js';
import { renderCompositionGrid } from './pipeline/composition.js';
import { registerHelpers } from './pipeline/helpers.js';

import { get, all, run, generateId } from './db/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '../..');

function fromRoot(...segments) {
  return path.join(PROJECT_ROOT, ...segments);
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
async function boot() {
  // 1. Read site config — everything downstream needs this
  if (!fs.existsSync(fromRoot('site.config.json'))) {
    console.error('Site config file not found');
    process.exit(1);
  }

  const siteConfig = JSON.parse(
    fs.readFileSync(fromRoot('site.config.json'), 'utf-8'),
  );
  console.log(`Starting "${siteConfig.site.name}"...`);

  // 2. Initialize database — creates the file, enables WAL, runs migrations
  initDatabase(fromRoot('data', 'cms.db'));

  // 3. Load content types — scans content-types/ folders, registers each in
  //    the in-memory registry and ensures a row in the content_types DB table
  await loadAllTypes(fromRoot('content-types'));

  // 4. Register shared Handlebars helpers and partials
  registerHandlebarsHelpers();
  registerHandlebarsPartials(fromRoot('templates', 'shared', 'partials'));

  // 5. Create and start the Express server
  const app = createApp(siteConfig);
  const port = siteConfig.server?.port || 3000;

  console.log(all("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name;"));

  app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
  });
}

// ---------------------------------------------------------------------------
// Handlebars setup
// ---------------------------------------------------------------------------

function registerHandlebarsHelpers() {
  registerHelpers();
  console.log('Registered Handlebars helpers.');
}

function registerHandlebarsPartials(partialsDir) {
  if (!fs.existsSync(partialsDir)) {
    console.log('No shared partials directory found, skipping.');
    return;
  }

  const files = fs.readdirSync(partialsDir).filter((f) => f.endsWith('.hbs'));

  for (const file of files) {
    const name = `shared/${path.basename(file, '.hbs')}`;
    const source = fs.readFileSync(path.join(partialsDir, file), 'utf-8');
    Handlebars.registerPartial(name, source);
  }

  console.log(`Registered ${files.length} shared partial(s).`);
}

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------
boot().catch((err) => {
  console.error('Fatal error during boot:', err);
  process.exit(1);
});
