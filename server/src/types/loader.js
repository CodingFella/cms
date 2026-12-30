// server/src/types/loader.js
// Scans the content-types/ directory on startup, validates each folder,
// and registers every valid type in both the in-memory registry and the DB.

import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'node:url';
import Handlebars from 'handlebars';
import { register } from './registry.js';
import { registerHelpers } from '../pipeline/helpers.js';
import { registerPartials } from '../pipeline/partials.js';
import { get, run, generateId } from '../db/index.js';

// The four files every content type must have.
const REQUIRED_FILES = [
  'schema.json',
  'driver.js',
  'template.hbs',
  'AGENTS.md',
];

// Where types were loaded from; the type writer saves back to the same place.
let typesDir = null;

/** @returns {string} absolute path of the content-types/ folder in use */
export function getTypesDir() {
  return typesDir;
}

/**
 * Scan the content-types directory and load each valid type.
 * @param {string} contentTypesDir - absolute path to the content-types/ folder
 */
export async function loadAllTypes(contentTypesDir) {
  if (!fs.existsSync(contentTypesDir)) {
    console.error(`Content types directory not found: ${contentTypesDir}`);
    return;
  }
  typesDir = contentTypesDir;

  // Templates depend on these — register them wherever types load,
  // so any render path (server, seed, tests) has them. Idempotent.
  registerHelpers();
  registerPartials();

  // Get all subdirectories (each one is a potential content type)
  const folders = fs
    .readdirSync(contentTypesDir, { withFileTypes: true })
    // Dot folders are types still being written (see writer.js)
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
    .map((entry) => entry.name);

  if (folders.length === 0) {
    console.warn('No content type folders found.');
    return;
  }

  for (const folderName of folders) {
    try {
      await loadType(contentTypesDir, folderName);
    } catch (err) {
      console.error(
        `Failed to load content type "${folderName}":`,
        err.message,
      );
    }
  }
}

/**
 * Load a single content type from its folder. Loading it again replaces the
 * registered type, except for driver.js: Node caches imported modules.
 * @param {string} baseDir - the content-types/ directory
 * @param {string} folderName - the subfolder name (e.g., "product")
 */
export async function loadType(baseDir, folderName) {
  const typeDir = path.join(baseDir, folderName);

  // 1. Check all required files exist
  const missing = REQUIRED_FILES.filter(
    (file) => !fs.existsSync(path.join(typeDir, file)),
  );

  if (missing.length > 0) {
    console.error(`Skipping "${folderName}": missing ${missing.join(', ')}`);
    return;
  }

  // 2. Read and validate schema.json
  const schemaRaw = fs.readFileSync(path.join(typeDir, 'schema.json'), 'utf-8');
  const schema = JSON.parse(schemaRaw);

  if (!schema.name || !schema.fields) {
    throw new Error('schema.json must have "name" and "fields"');
  }

  if (schema.name !== folderName) {
    throw new Error(
      `schema.name "${schema.name}" does not match folder name "${folderName}"`,
    );
  }

  // 3. Dynamically import driver.js
  const driverPath = path.join(typeDir, 'driver.js');
  const driverModule = await import(pathToFileURL(driverPath).href);
  const driver = driverModule.default;

  if (typeof driver !== 'function') {
    throw new Error('driver.js must export a default function');
  }

  // 4. Read and compile template.hbs
  const templateSource = fs.readFileSync(
    path.join(typeDir, 'template.hbs'),
    'utf-8',
  );
  const template = Handlebars.compile(templateSource);

  // 5. Read AGENTS.md
  const agentsMd = fs.readFileSync(path.join(typeDir, 'AGENTS.md'), 'utf-8');

  // 6. Check if component.js exists
  const hasComponent = fs.existsSync(path.join(typeDir, 'component.js'));

  // 7. Ensure a row exists in the content_types DB table
  const entryType = schema.entryType || 'block';
  const contentTypeId = ensureContentTypeRow(folderName, entryType);

  // 8. Register in the in-memory registry
  register(folderName, {
    id: contentTypeId,
    name: folderName,
    entryType,
    schema,
    driver,
    template,
    agentsMd,
    hasComponent,
  });

  console.log(`Loaded content type: ${folderName}`);
}

/**
 * Make sure this content type has a row in the content_types table.
 * If it already exists (by name), return the existing stable ID.
 * If it's new, insert a row and return the generated ID.
 *
 * @param {string} name - the content type's folder name
 * @param {string} entryType - the type of content type, e.g. 'block', 'layout', 'page'
 * @returns {string} the stable content_type_id
 */
function ensureContentTypeRow(name, entryType) {
  const existing = get('SELECT id FROM content_types WHERE name = ?', [name]);

  if (existing) {
    return existing.id;
  }

  const id = generateId('ct');
  run('INSERT INTO content_types (id, name, entry_type) VALUES (?, ?, ?)', [
    id,
    name,
    entryType,
  ]);
  return id;
}
