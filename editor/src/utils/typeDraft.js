// editor/src/utils/typeDraft.js
//
// A content type while it is being edited. The schema keys fields by name,
// which can't hold two fields being renamed or a field with no name yet, so
// the draft is a list: { id, key, saved, def, items? }. `def` is the field's
// schema; a list's own fields live in `items` instead of `def.of.fields`.

import { starterGuide, starterTemplate } from './typeStarter';

const words = (text) =>
  text
    .normalize('NFD')
    .replace(/[^a-zA-Z0-9\s_-]/g, '')
    .split(/[\s_-]+/)
    .filter(Boolean);

/** "Call to Action" -> "call-to-action" */
export function toTypeName(label) {
  return words(label).join('-').toLowerCase().replace(/^[0-9-]+/, '');
}

/** "Button text" -> "buttonText", avoiding keys in `taken`. */
export function toFieldKey(label, taken = []) {
  const base = words(label)
    .map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w.toLowerCase()))
    .join('')
    .replace(/^[0-9]+/, '')
    .replace(/^[A-Z]/, (c) => c.toLowerCase());
  if (!base) return '';
  let key = base;
  for (let n = 2; taken.includes(key); n += 1) key = `${base}${n}`;
  return key;
}

function toDraftFields(fields, path = '') {
  return Object.entries(fields || {}).map(([key, def]) => ({
    id: `saved:${path}${key}`,
    key,
    saved: true,
    def,
    ...(def.type === 'list' && {
      items: toDraftFields(def.of?.fields, `${path}${key}.`),
    }),
  }));
}

function toSchemaFields(fields) {
  return Object.fromEntries(
    fields.map(({ key, def, items }) => [
      key,
      def.type === 'list'
        ? { ...def, of: { ...def.of, fields: toSchemaFields(items) } }
        : def,
    ]),
  );
}

let created = 0;

/** A field that was just added. Its key follows its label until edited. */
export function newField(type, settings = {}) {
  created += 1;
  return {
    id: `new:${created}`,
    key: '',
    saved: false,
    keyEdited: false,
    def: { type, label: '', ...structuredClone(settings) },
    ...(type === 'list' && { items: [] }),
  };
}

/** @param {Object} type - From GET /editor/types/:name */
export function draftFromType(type) {
  return {
    isNew: false,
    name: type.name,
    label: type.schema.label || type.name,
    description: type.schema.description || '',
    titlePath: [type.schema.display?.title ?? []].flat()[0] || '',
    savedTitle: type.schema.display?.title,
    fields: toDraftFields(type.schema.fields),
    usedIn: type.usage.filter((u) => u.used).map((u) => u.place),
    template: type.template,
    guide: type.guide,
  };
}

/** `template` and `guide` are null while they follow the fields. */
export function emptyDraft() {
  return {
    isNew: true,
    name: '',
    nameEdited: false,
    label: '',
    description: '',
    titlePath: '',
    fields: [],
    usedIn: ['page.body'],
    template: null,
    guide: null,
  };
}

export const templateOf = (draft) =>
  draft.template ?? starterTemplate(draft.name, draft.fields);

export const guideOf = (draft) =>
  draft.guide ?? starterGuide(draft.label, draft.description, draft.fields);

const NAMING_TYPES = ['text', 'longText', 'richText', 'heading', 'number', 'enum', 'date'];

/** Fields that can name a block in the editor, as `display.title` paths. */
export function titleOptions(draft) {
  return draft.fields.flatMap(({ key, def, items = [] }) => {
    if (!key) return [];
    const label = def.label || key;
    if (NAMING_TYPES.includes(def.type)) return [{ path: key, label }];
    return items
      .filter((item) => item.key && NAMING_TYPES.includes(item.def.type))
      .map((item) => ({
        path: `${key}.0.${item.key}`,
        label: `${label}: first ${item.def.label || item.key}`,
      }));
  });
}

/** The chosen title field, or the first usable one if it is gone. */
export function titlePathOf(draft) {
  const options = titleOptions(draft);
  return (
    options.find((o) => o.path === draft.titlePath)?.path ?? options[0]?.path ?? ''
  );
}

/** The schema part of a save. */
export function toSchema(draft) {
  const path = titlePathOf(draft);
  // An unchanged title keeps its fallbacks, e.g. ["label", "headline"].
  const title =
    [draft.savedTitle ?? []].flat()[0] === path ? draft.savedTitle : path ? [path] : undefined;
  return {
    label: draft.label.trim(),
    description: draft.description.trim(),
    display: { title },
    fields: toSchemaFields(draft.fields),
  };
}

/** Everything a save sends, except the version. */
export function toPayload(draft) {
  return {
    name: draft.name,
    schema: toSchema(draft),
    template: templateOf(draft),
    guide: guideOf(draft),
    usedIn: draft.usedIn,
  };
}

/**
 * Problems the server can't see, because it gets fields keyed by name: two
 * with the same key would silently become one.
 * @returns {Object} messages by field id
 */
export function findFieldErrors(fields) {
  const errors = {};
  const seen = new Set();
  for (const field of fields) {
    if (!field.key) {
      errors[field.id] = field.def.label.trim()
        ? 'Give the field a key'
        : 'Give the field a label';
    } else if (seen.has(field.key)) {
      errors[field.id] = `Another field already uses the key "${field.key}"`;
    }
    seen.add(field.key);
    if (field.items) {
      const inner = findFieldErrors(field.items);
      if (Object.keys(inner).length) {
        Object.assign(errors, inner);
        errors[field.id] ??= 'Fix the fields inside this list';
      }
    }
  }
  return errors;
}

/** Turn the server's messages, keyed `fields.items.heading`, into ones by id. */
export function errorsById(fields, serverErrors, path = 'fields') {
  const errors = {};
  for (const field of fields) {
    const at = `${path}.${field.key}`;
    if (serverErrors[at]) errors[field.id] = serverErrors[at];
    if (field.items) {
      const inner = errorsById(field.items, serverErrors, at);
      if (Object.keys(inner).length) {
        Object.assign(errors, inner);
        errors[field.id] ??= 'Fix the fields inside this list';
      }
    }
  }
  return errors;
}

/** The label for a field path from the impact check, "items.heading". */
export function labelForPath(schema, path) {
  const [key, ...rest] = path.split('.');
  const def = schema?.fields?.[key];
  const label = def?.label || key;
  return rest.length && def?.of
    ? `${label}: ${labelForPath(def.of, rest.join('.'))}`
    : label;
}
