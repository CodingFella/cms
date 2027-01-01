// server/src/types/schemaRules.js
// What a content type edited in the browser may look like. Pure checks on the
// schema and template; writer.js adds the ones that need files or the database.

import Handlebars from 'handlebars';
import { canBeInContent } from '../content.js';
import { getTaxonomy } from '../taxonomies.js';

/** Field types the editor has a control for and can configure. */
const FIELD_TYPES = [
  'text',
  'longText',
  'url',
  'richText',
  'content',
  'heading',
  'number',
  'boolean',
  'enum',
  'choices',
  'date',
  'image',
  'reference',
  'terms',
  'table',
  'list',
];

// Fields that an item of a list can't have.
const NOT_IN_LISTS = ['list', 'terms', 'table'];

const HEADING_LEVELS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];

// Tags the rich text editor can produce. Templates output richText unescaped,
// so this list is a security boundary: never add script, style or iframe.
const RICH_TEXT_TAGS = [
  'p',
  ...HEADING_LEVELS,
  'strong',
  'em',
  'a',
  'ul',
  'ol',
  'li',
  'blockquote',
  'br',
];

// Paragraph styles the editor can apply (sanitize.js, richTextStyles.js).
const TEXT_STYLES = ['lead'];

// Fields the code reads by name (models/entries.js, pipeline/page.js,
// pipeline/sectionMenu.js, pipeline/sidebar.js, pipeline/department.js, and the page, link and layout editors).
const LOCKED_FIELDS = {
  page: [
    'title',
    'parent',
    'layout',
    'summary',
    'body',
    'sidebarType',
    'sidebar',
    'showTitle',
    'breadcrumbs',
    'sectionMenu',
    'hideFromMenu',
    'menuLabel',
    'departmentStart',
    'departmentName',
    'departmentUrl',
    'departmentLogo',
    'departmentMenu',
    'departmentLinks',
    'departmentFooterHeading',
    'departmentAddress',
    'departmentColumns',
    'departmentSocialLinks',
  ],
  link: ['label', 'url', 'parent'],
  layout: ['name', 'isDefault', 'sidebarType', 'composition'],
};

// The same for stories, people, policies and programs (models/records.js, pipeline/page.js, and their
// drivers and lists). Not every one of them has all.
const RECORD_FIELDS = [
  'hasPage',
  'breadcrumbs',
  'sortName',
  'prefix',
  'suffix',
  'classYear',
  'publishDate',
  'endDate',
  'summary',
  'listText',
  'image',
  'hideFromSearch',
  'externalUrl',
  'byline',
  'authors',
  'related',
  'topics',
  'departments',
  'groups',
  'tags',
  'jobTitle',
  'email',
  'phone',
  'office',
  'areas',
  'categories',
  'effectiveDate',
  'revisedDate',
  'monthOnly',
  'listTitle',
  'keywords',
  'offeredAs',
  'link',
];

const TYPE_NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const FIELD_KEY = /^[a-z][a-zA-Z0-9]*$/;

// Words a template would read as something other than the field.
const TEMPLATE_WORDS = ['this', 'else', 'true', 'false', 'null', 'undefined'];

/** @returns {string|null} what is wrong with a new type's name */
export function typeNameError(name) {
  if (typeof name !== 'string' || !TYPE_NAME.test(name)) {
    return 'Use lowercase letters, numbers and dashes, starting with a letter';
  }
  // /types/new is the editor's create screen
  if (name === 'new') return '"new" is reserved';
  return null;
}

function fieldKeyError(key) {
  if (!FIELD_KEY.test(key)) {
    return 'The key needs letters and numbers only, starting with a lowercase letter';
  }
  if (
    key in Object.prototype ||
    key in Handlebars.helpers ||
    TEMPLATE_WORDS.includes(key)
  ) {
    return `"${key}" has a special meaning in templates; use another key`;
  }
  return null;
}

/**
 * Fields that can't be removed or made optional/required.
 * @param {Object} schema
 * @param {boolean} isTextType - some page's `textType` names this type
 * @returns {string[]}
 */
export function lockedFields(schema, isTextType) {
  const entries = Object.entries(schema.fields);
  const locked = new Set([
    ...(LOCKED_FIELDS[schema.entryType] || []),
    ...(schema.collection ? RECORD_FIELDS : []),
  ]);
  for (const [key, def] of entries) {
    if (def.type === 'composition') locked.add(key);
  }
  // The page document writes prose into the text type's first richText field, and
  // its toolbar sets the alignment.
  const prose = entries.find(([, def]) => def.type === 'richText');
  if (isTextType && prose) locked.add(prose[0]).add('align');
  return entries.map(([key]) => key).filter((key) => locked.has(key));
}

const isWhole = (n) => Number.isInteger(n) && n >= 0;

/** Check a min/max pair of settings. */
function rangeError(def, minKey, maxKey, isValid, noun) {
  for (const key of [minKey, maxKey]) {
    if (def[key] !== undefined && !isValid(def[key])) {
      return `The ${noun} limits must be ${isValid === isWhole ? 'whole numbers, 0 or more' : 'numbers'}`;
    }
  }
  return def[minKey] > def[maxKey]
    ? `The minimum ${noun} is above the maximum`
    : null;
}

/** Check what formatting a text can have. */
function textError(def) {
  if (
    !Array.isArray(def.allowedTags) ||
    !def.allowedTags.includes('p') ||
    !def.allowedTags.every((tag) => RICH_TEXT_TAGS.includes(tag))
  ) {
    return `Allowed formatting must include p, and only: ${RICH_TEXT_TAGS.join(', ')}`;
  }
  if (
    def.textStyles !== undefined &&
    (!Array.isArray(def.textStyles) ||
      !def.textStyles.every((style) => TEXT_STYLES.includes(style)))
  ) {
    return `Text styles can only be: ${TEXT_STYLES.join(', ')}`;
  }
  return null;
}

/** Check one field's settings. @returns {string|null} */
function settingsError(def, schemaOf) {
  switch (def.type) {
    case 'text':
    case 'longText':
      return rangeError(def, 'minLength', 'maxLength', isWhole, 'length');
    case 'heading':
      if (
        !Array.isArray(def.levels) ||
        def.levels.length === 0 ||
        !def.levels.every((level) => HEADING_LEVELS.includes(level))
      ) {
        return 'Allow at least one heading level';
      }
      return rangeError(def, 'minLength', 'maxLength', isWhole, 'length');
    case 'content':
      if (
        !Array.isArray(def.allowedTypes) ||
        !def.allowedTypes.every((name) => canBeInContent(schemaOf(name)))
      ) {
        return 'Only simple blocks can go in the content, not banners or blocks with others inside';
      }
      return textError(def);
    case 'richText':
      return textError(def);
    case 'number':
      return rangeError(def, 'min', 'max', Number.isFinite, 'number');
    case 'enum':
    case 'choices': {
      const { values } = def;
      if (!Array.isArray(values) || values.length === 0) {
        return 'Add at least one option';
      }
      if (!values.every((v) => typeof v === 'string' && v.trim())) {
        return "Options can't be empty";
      }
      if (new Set(values).size !== values.length) {
        return 'Two options are the same';
      }
      const defaults = def.type === 'enum' ? [def.default] : def.default;
      if (def.default !== undefined && !(Array.isArray(defaults) && defaults.every((v) => values.includes(v)))) {
        return `The default, "${def.default}", is not one of the options`;
      }
      return null;
    }
    case 'reference':
      return schemaOf(def.to) ? null : 'Choose what it links to';
    case 'terms':
      if (!getTaxonomy(def.taxonomy)) return 'Choose a taxonomy';
      return rangeError(def, 'minItems', 'maxItems', isWhole, 'terms');
    case 'list':
      if (typeof (def.itemLabel ?? '') !== 'string') return 'The name of an item must be text';
      return rangeError(def, 'minItems', 'maxItems', isWhole, 'items');
    default:
      return null;
  }
}

/**
 * Check a set of fields against the saved ones. Errors are added under
 * `fields.<key>`, and `fields.<list>.<key>` inside a list.
 *
 * @param {Object} next    - Fields by key, as edited
 * @param {Object} saved   - Fields by key, as on disk
 * @param {Object} errors  - Accumulator, mutated in place
 * @param {(name: string) => Object|undefined} schemaOf
 * @param {string} [path]
 */
export function checkFields(next, saved, errors, schemaOf, path = 'fields') {
  const inList = path !== 'fields';

  for (const [key, def] of Object.entries(next)) {
    const at = `${path}.${key}`;
    if (!def || typeof def !== 'object' || Array.isArray(def)) {
      errors[at] = 'Not a valid field';
      continue;
    }
    const before = Object.hasOwn(saved, key) ? saved[key] : null;

    if (before && before.type !== def.type) {
      errors[at] = "A saved field's type can't change. Remove it and add a new one";
      continue;
    }
    if (!before) {
      const keyError = fieldKeyError(key);
      if (keyError) {
        errors[at] = keyError;
        continue;
      }
      if (!FIELD_TYPES.includes(def.type) || (inList && NOT_IN_LISTS.includes(def.type))) {
        errors[at] = `Unsupported field type: ${def.type}`;
        continue;
      }
    }
    // Older schemas have fields with no label; the editor then shows the key.
    if (
      typeof (def.label ?? '') !== 'string' ||
      (!before && !def.label?.trim())
    ) {
      errors[at] = 'Give the field a label';
      continue;
    }

    const problem = settingsError(def, schemaOf);
    if (problem) errors[at] = problem;

    if (def.type === 'list') {
      const itemFields = def.of?.fields;
      if (
        def.of?.type !== 'object' ||
        !itemFields ||
        Object.keys(itemFields).length === 0
      ) {
        errors[at] = 'Add at least one field to each item';
      } else {
        checkFields(itemFields, before?.of?.fields || {}, errors, schemaOf, at);
      }
    }
  }
}

// Finds helpers and partials that don't exist. Handlebars only notices those
// while rendering, which would take down every page using the type.
class NameChecker extends Handlebars.Visitor {
  constructor() {
    super();
    this.problem = null;
    this.inline = new Set(); // partials the template makes itself
  }
  checkHelper(node) {
    const isCall = node.params.length > 0 || node.hash?.pairs.length > 0;
    if (isCall && !(node.path.original in Handlebars.helpers)) {
      this.problem ??= `Line ${node.loc.start.line}: there is no helper named "${node.path.original}"`;
    }
  }
  MustacheStatement(node) {
    this.checkHelper(node);
    super.MustacheStatement(node);
  }
  BlockStatement(node) {
    this.checkHelper(node);
    super.BlockStatement(node);
  }
  SubExpression(node) {
    this.checkHelper(node);
    super.SubExpression(node);
  }
  DecoratorBlock(node) {
    if (node.path.original === 'inline') this.inline.add(node.params[0]?.value);
    super.DecoratorBlock(node);
  }
  checkPartial(node) {
    const { original: name } = node.name;
    if (!this.inline.has(name) && !(name in Handlebars.partials)) {
      this.problem ??= `Line ${node.loc.start.line}: there is no partial named "${name}"`;
    }
  }
  PartialStatement(node) {
    this.checkPartial(node);
    super.PartialStatement(node);
  }
  // Without its partial, Handlebars would show only what is inside the block.
  PartialBlockStatement(node) {
    this.checkPartial(node);
    super.PartialBlockStatement(node);
  }
}

/** @returns {string|null} why a template can't be used */
export function templateError(source) {
  if (typeof source !== 'string') return 'The template must be text';
  try {
    const ast = Handlebars.parse(source);
    Handlebars.precompile(ast);
    const checker = new NameChecker();
    checker.accept(ast);
    return checker.problem;
  } catch (err) {
    return err.message;
  }
}

/** Schema JSON in this repo's style: short lists of values stay on one line. */
export function formatSchema(value, indent = '') {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);

  const inner = `${indent}  `;
  if (Array.isArray(value)) {
    if (value.every((item) => item === null || typeof item !== 'object')) {
      return `[${value.map((item) => JSON.stringify(item)).join(', ')}]`;
    }
    const items = value.map((item) => inner + formatSchema(item, inner));
    return `[\n${items.join(',\n')}\n${indent}]`;
  }

  const lines = Object.entries(value)
    .filter(([, item]) => item !== undefined)
    .map(
      ([key, item]) =>
        `${inner}${JSON.stringify(key)}: ${formatSchema(item, inner)}`,
    );
  return lines.length ? `{\n${lines.join(',\n')}\n${indent}}` : '{}';
}
