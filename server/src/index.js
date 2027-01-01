// src/index.js
// Boot up file — starts the CMS in order:
//   1. Config  →  2. Database  →  3. Content types  →  4. Handlebars  →  5. CSS  →  6. Express

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Handlebars from 'handlebars';

import { initDatabase } from './db/index.js';
import { loadAllTypes } from './types/loader.js';
import { startNewsSync } from './models/news.js';
import { createApp } from './server.js';
import { registerHelpers } from './pipeline/helpers.js';
import { startStyles, watchStyles } from './styles.js';
import { typesAreEditable } from './types/writer.js';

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
  initDatabase(process.env.CMS_DB || fromRoot('data', 'cms.db'));

  // 3. Load content types — scans content-types/ folders, registers each in
  //    the in-memory registry and ensures a row in the content_types DB table
  await loadAllTypes(fromRoot('content-types'));

  // 4. Register shared Handlebars helpers
  registerHandlebarsHelpers();

  // 5. Compile the CSS for the classes in the templates
  await startStyles(siteConfig);
  if (typesAreEditable()) watchStyles();

  // 6. Create and start the Express server
  const app = createApp(siteConfig);
  const port = Number(process.env.PORT) || siteConfig.server?.port || 3000;

  app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
    if (siteConfig.newsSite) startNewsSync(siteConfig.newsSite);
  });
}

// ---------------------------------------------------------------------------
// Handlebars setup
// ---------------------------------------------------------------------------

function registerHandlebarsHelpers() {
  registerHelpers();
  console.log('Registered Handlebars helpers.');
}

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------
boot().catch((err) => {
  console.error('Fatal error during boot:', err);
  process.exit(1);
});
