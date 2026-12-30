// server/src/types/writer.js
// Create and edit content types. The files in content-types/ stay the source
// of truth: this writes them, then reloads the type so no restart is needed.

import fs from 'fs';
import path from 'path';
import { createHash, randomUUID } from 'crypto';
import { isDeepStrictEqual } from 'util';
import { all } from '../db/index.js';
import { sanitizeFields } from '../sanitize.js';
import { validateFields, ValidationError } from '../validation.js';
import { refreshStyles } from '../styles.js';
import { getTypesDir, loadType } from './loader.js';
import { getAllTypes, getType, hasType } from './registry.js';
import {
  checkFields,
  formatSchema,
  lockedFields,
  templateError,
  typeNameError,
} from './schemaRules.js';

const DRIVER = `export default function driver(entry, context) {
  return { ...entry };
}
`;

/** The type exists or changed since it was opened. */
export class TypeConflictError extends Error {
  constructor(message) {
    super(message);
    this.name = 'TypeConflictError';
  }
}

/**
 * Types can only be edited where the source files are, on a developer's
 * machine; deployed servers get them through git. `npm run dev` sets this.
 */
export function typesAreEditable() {
  return process.env.CMS_EDIT_TYPES === '1';
}

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------

const fileOf = (name, file) => path.join(getTypesDir(), name, file);

function readSchema(name) {
  return JSON.parse(fs.readFileSync(fileOf(name, 'schema.json'), 'utf-8'));
}

const isEmpty = (value) =>
  value === undefined ||
  value === null ||
  value === '' ||
  (Array.isArray(value) && value.length === 0) ||
  (typeof value === 'object' && value.text === '');

/** Every composition field that exists: where a block could be allowed. */
function compositions() {
  return getAllTypes().flatMap(({ name }) => {
    const schema = readSchema(name);
    return Object.entries(schema.fields)
      .filter(([, def]) => def.type === 'composition')
      .map(([field, def]) => ({ name, schema, field, def }));
  });
}

/** Names one composition, e.g. "page.body": a page also has a sidebar. */
const placeOf = ({ name, field }) => `${name}.${field}`;

/**
 * Where a type may be used, from the `allowedTypes` of every composition.
 * `locked` marks a page's text type, which its content can't do without.
 */
function usageOf(name, entryType) {
  if (entryType !== 'block' && entryType !== 'container') return [];
  const all = compositions();
  return all.map((place) => {
    const { name: parent, schema, field, def } = place;
    const several = all.filter((other) => other.name === parent).length > 1;
    return {
      place: placeOf(place),
      label: (several && def.label) || schema.label || parent,
      used: (def.allowedTypes || []).includes(name),
      locked: def.textType === name,
    };
  });
}

/**
 * A content type as it is on disk, which may be newer than what is loaded.
 * @param {string} name
 * @returns {Object|null} null for an unknown type
 */
export function readType(name) {
  // Only registered names reach the file system, so a name can't be a path.
  if (!hasType(name)) return null;

  const schema = readSchema(name);
  const template = fs.readFileSync(fileOf(name, 'template.hbs'), 'utf-8');
  const guide = fs.readFileSync(fileOf(name, 'AGENTS.md'), 'utf-8');
  const entryType = schema.entryType || 'block';
  const usage = usageOf(name, entryType);

  return {
    id: getType(name).id,
    name,
    entryType,
    schema,
    template,
    guide,
    usage,
    lockedFields: lockedFields(
      { ...schema, entryType },
      usage.some((u) => u.locked),
    ),
    version: createHash('sha256')
      .update(JSON.stringify([schema, template, guide, usage]))
      .digest('hex'),
  };
}

// ---------------------------------------------------------------------------
// Checking
// ---------------------------------------------------------------------------

/** Field paths that hold a value anywhere in the type's history. */
function storedPaths(typeId) {
  const paths = new Set();
  function walk(fields, prefix) {
    for (const [key, value] of Object.entries(fields || {})) {
      if (isEmpty(value)) continue;
      paths.add(prefix + key);
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item && typeof item === 'object') walk(item, `${prefix}${key}.`);
        }
      }
    }
  }
  const revisions = all(
    `SELECT r.fields FROM revisions r
     JOIN entries e ON e.id = r.entry_id
     WHERE e.content_type_id = ?`,
    [typeId],
  );
  for (const row of revisions) walk(JSON.parse(row.fields), '');
  return paths;
}

/**
 * A new field must not pick up values left behind by a removed one. Besides
 * being confusing, old plain text would turn into richText that was never
 * sanitized, and templates output richText unescaped.
 */
function checkReusedKeys(next, saved, stored, errors, prefix = '') {
  for (const [key, def] of Object.entries(next)) {
    const at = prefix + key;
    const before = Object.hasOwn(saved, key) ? saved[key] : null;
    if (!before && stored.has(at)) {
      errors[`fields.${at}`] ??=
        `Saved content still has values for "${key}" from a removed field; use another key`;
    }
    if (before && def.type === 'list') {
      checkReusedKeys(
        def.of?.fields || {},
        before.of?.fields || {},
        stored,
        errors,
        `${at}.`,
      );
    }
  }
}

/** Keep `display` pointing at fields that exist. */
function repairDisplay(display, fields, savedFields) {
  const exists = (at) => {
    const root = String(at).split('.')[0];
    // `path` and `status` are entry columns, not fields: leave them alone.
    return Object.hasOwn(fields, root) || !Object.hasOwn(savedFields, root);
  };
  const titles = [display?.title ?? []].flat().filter(exists);
  const next = {
    ...display,
    title: titles.length ? titles : Object.keys(fields).slice(0, 1),
  };
  // Page and layout store a single name rather than a list; don't reformat it.
  if (typeof display?.title === 'string' && next.title.length === 1) {
    next.title = next.title[0];
  }
  if (Array.isArray(display?.list)) next.list = display.list.filter(exists);
  return next;
}

/**
 * Apply an edit to the schema on disk. Everything the editor doesn't manage
 * (slug, entryType, textType, slotPosition, ...) is kept.
 * @returns {{ schema: Object, errors: Object }}
 */
function applyEdit(current, edit) {
  const errors = {};
  const { schema: saved, lockedFields: locked } = current;
  const { label, description, fields, display } = edit || {};

  if (typeof label !== 'string' || !label.trim()) errors.label = 'Give it a name';
  if (typeof (description ?? '') !== 'string') {
    errors.description = 'The description must be text';
  }
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) {
    errors.fields = 'Fields are missing';
    return { schema: saved, errors };
  }
  if (Object.keys(fields).length === 0) errors.fields = 'Add at least one field';

  checkFields(fields, saved.fields, errors, hasType);

  const nextFields = {};
  for (const [key, def] of Object.entries(fields)) {
    const before = Object.hasOwn(saved.fields, key) ? saved.fields[key] : null;
    if (before?.type === 'composition') {
      // Only its wording: allowedTypes is edited from the block's side.
      nextFields[key] = {
        ...before,
        label: def?.label,
        description: def?.description,
      };
    } else {
      nextFields[key] = def;
    }
  }
  for (const key of locked) {
    if (!Object.hasOwn(fields, key)) {
      errors[`fields.${key}`] = "This field is built in and can't be removed";
    } else if (!!nextFields[key]?.required !== !!saved.fields[key].required) {
      errors[`fields.${key}`] = "Whether a built-in field is required can't change";
    }
  }

  const schema = { ...saved, label: label?.trim?.(), description };
  if (!description) delete schema.description;
  schema.display = repairDisplay(
    display?.title === undefined
      ? saved.display
      : { ...saved.display, title: display.title },
    nextFields,
    saved.fields,
  );
  schema.fields = nextFields;
  // undefined settings would survive a comparison but not the file
  return { schema: JSON.parse(JSON.stringify(schema)), errors };
}

function checkText({ template, guide }, errors) {
  const problem = templateError(template);
  if (problem) errors.template = problem;
  if (typeof guide !== 'string') errors.guide = 'The AI guide must be text';
}

function throwIfAny(errors) {
  if (Object.keys(errors).length > 0) throw new ValidationError(errors);
}

// ---------------------------------------------------------------------------
// Writing
// ---------------------------------------------------------------------------

/** Schemas of other types to change so `usedIn`, a list of places, holds. */
function usageWrites(name, usedIn) {
  if (!Array.isArray(usedIn)) return [];
  const changed = new Map(); // one schema per type, which may hold several places
  for (const place of compositions()) {
    const { name: parent, schema, field, def } = place;
    const allowed = def.allowedTypes || [];
    const used = usedIn.includes(placeOf(place)) || def.textType === name;
    if (used === allowed.includes(name)) continue;
    if (!changed.has(parent)) changed.set(parent, structuredClone(schema));
    changed.get(parent).fields[field].allowedTypes = used
      ? [...allowed, name]
      : allowed.filter((other) => other !== name);
  }
  return [...changed].map(([type, schema]) => ({
    type,
    file: 'schema.json',
    content: `${formatSchema(schema)}\n`,
  }));
}

/** Replace a file in one step, so a crash can't leave half of it. */
function replaceFile(file, content) {
  const temp = `${file}.${randomUUID()}.tmp`;
  fs.writeFileSync(temp, content);
  fs.renameSync(temp, file);
}

/**
 * Write files and reload their types. If anything fails, put the old files
 * back, so what is on disk always loads.
 * @param {{ type: string, file: string, content: string }[]} writes
 */
async function writeAndReload(writes) {
  const names = new Set(writes.map((w) => w.type));
  const before = writes.map(({ type, file }) => ({
    path: fileOf(type, file),
    content: fs.readFileSync(fileOf(type, file), 'utf-8'),
  }));
  try {
    for (const { type, file, content } of writes) {
      replaceFile(fileOf(type, file), content);
    }
    for (const name of names) await loadType(getTypesDir(), name);
  } catch (err) {
    for (const old of before) replaceFile(old.path, old.content);
    for (const name of names) await loadType(getTypesDir(), name);
    throw err;
  }
}

/**
 * Create a block type.
 * @param {{ name: string, schema: Object, template: string, guide: string, usedIn?: string[] }} input
 * @returns {Promise<Object>} the new type, as readType returns it
 */
export async function createType({ name, schema: edit, template, guide, usedIn }) {
  const nameError = typeNameError(name);
  const blank = {
    schema: { name, label: '', entryType: 'block', description: '', display: {}, fields: {} },
    lockedFields: [],
  };
  const { schema, errors } = applyEdit(blank, edit);
  if (nameError) errors.name = nameError;
  checkText({ template, guide }, errors);
  throwIfAny(errors);

  const dir = path.join(getTypesDir(), name);
  // An empty folder is fine to fill; anything else is someone's work.
  if (hasType(name) || (fs.existsSync(dir) && fs.readdirSync(dir).length > 0)) {
    throw new TypeConflictError(`content-types/${name} already exists`);
  }

  // Build it out of sight, then move it into place whole.
  const temp = path.join(getTypesDir(), `.${name}-${randomUUID()}`);
  try {
    fs.mkdirSync(temp);
    fs.writeFileSync(path.join(temp, 'schema.json'), `${formatSchema(schema)}\n`);
    fs.writeFileSync(path.join(temp, 'driver.js'), DRIVER);
    fs.writeFileSync(path.join(temp, 'template.hbs'), template);
    fs.writeFileSync(path.join(temp, 'AGENTS.md'), guide);
    fs.renameSync(temp, dir);
  } catch (err) {
    fs.rmSync(temp, { recursive: true, force: true });
    throw err;
  }

  await loadType(getTypesDir(), name);
  await writeAndReload(usageWrites(name, usedIn));
  await refreshStyles();
  return readType(name);
}

/**
 * Save an edited type.
 * @param {string} name
 * @param {{ version: string, schema: Object, template: string, guide: string, usedIn?: string[] }} input
 *   `version` is the one readType returned when the type was opened
 * @returns {Promise<Object|null>} the saved type, or null if unknown
 */
export async function updateType(name, { version, schema: edit, template, guide, usedIn }) {
  const current = readType(name);
  if (!current) return null;
  if (version !== current.version) {
    throw new TypeConflictError(
      'This type changed since you opened it. Reload to get the latest version',
    );
  }

  const { schema, errors } = applyEdit(current, edit);
  checkReusedKeys(schema.fields, current.schema.fields, storedPaths(current.id), errors);
  checkText({ template, guide }, errors);
  throwIfAny(errors);

  // Only touch files that changed, to keep the diff to what was edited.
  const writes = [];
  const add = (file, content) => writes.push({ type: name, file, content });
  const sameOrder =
    JSON.stringify(schema.fields) === JSON.stringify(current.schema.fields);
  if (!isDeepStrictEqual(schema, current.schema) || !sameOrder) {
    add('schema.json', `${formatSchema(schema)}\n`);
  }
  if (template !== current.template) add('template.hbs', template);
  if (guide !== current.guide) add('AGENTS.md', guide);
  // A container can hold containers: that change is to the schema just edited.
  await writeAndReload(writes);
  if (current.usage.length > 0) await writeAndReload(usageWrites(name, usedIn));
  if (template !== current.template) await refreshStyles();

  return readType(name);
}

// ---------------------------------------------------------------------------
// Impact
// ---------------------------------------------------------------------------

/** "items.0.heading" -> "items.heading": the field, not the item. */
const fieldPath = (at) => at.replace(/\.\d+(?=\.|$)/g, '');

/**
 * What an edit would do to the content already saved in this database.
 *
 * @param {string} name
 * @param {Object} edit - { label, description, display, fields }
 * @returns {{ kind: 'removed'|'invalid'|'formatting', field: string, count: number, message?: string }[]|null}
 *   removed: entries that have a value the editor would no longer show;
 *   invalid: entries that would need fixing before they can be saved again;
 *   formatting: entries whose rich text would lose formatting on the next save
 */
export function typeImpact(name, edit) {
  const current = readType(name);
  if (!current) return null;
  const { schema: next, errors } = applyEdit(current, edit);
  throwIfAny(errors);

  const changes = new Map();
  function count(kind, field, message) {
    const id = `${kind} ${field}`;
    if (!changes.has(id)) changes.set(id, { kind, field, count: 0, message });
    changes.get(id).count += 1;
  }

  const saved = current.schema;
  const removed = Object.keys(saved.fields).filter(
    (key) => !Object.hasOwn(next.fields, key),
  );
  const entries = all(
    'SELECT fields FROM entries WHERE content_type_id = ? AND deleted_at IS NULL',
    [current.id],
  );
  for (const row of entries) {
    const fields = JSON.parse(row.fields);

    for (const key of removed) if (!isEmpty(fields[key])) count('removed', key);

    const old = validateFields(saved, fields).errors;
    const seen = new Set();
    for (const [at, message] of Object.entries(validateFields(next, fields).errors)) {
      const field = fieldPath(at);
      if (old[at] || seen.has(field)) continue;
      seen.add(field);
      count('invalid', field, message);
    }

    const before = sanitizeFields(saved, fields);
    const after = sanitizeFields(next, fields);
    for (const key of Object.keys(next.fields)) {
      if (!isDeepStrictEqual(before[key], after[key])) count('formatting', key);
    }
  }
  return [...changes.values()];
}
