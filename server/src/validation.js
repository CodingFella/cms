// src/validation.js
// Validate that entry fields match their content type schema

import { isHeadingLink } from './headings.js';
import { hasLargeHeading, isContent, levelAbove } from './content.js';
import { isBackground } from './pipeline/backgrounds.js';
import { isEmptyTable, isTable, tableError } from './tables.js';

export class ValidationError extends Error {
  constructor(errors) {
    super('Validation failed');
    this.name = 'ValidationError';
    this.fieldErrors = errors;
  }
}

// A path for a page here, else a full address. Nothing that could be a script.
// As toHref in the editor (utils/links.js).
export const URL_VALUE = /^(https?:\/\/|mailto:|tel:|[/#])\S*$/i;

const plural = (n, noun) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/** For schemas without a content field, or with one that is empty */
const noSchemas = () => {
  throw new Error('validateFields needs `schemaOf` for the blocks in a content field');
};

/**
 * @param {Object} schema - The fields definition from schema.json
 * @param {Object} fields - The actual field values to validate
 * @param {(type: string) => Object|undefined} [schemaOf] - The schemas of the blocks that
 *   are in its content fields
 * @returns {{ valid: boolean, errors: Object.<string, string>, malformed: Object.<string, string> }}
 *   `malformed`: those of the errors that are no mistake of an editor but data of the
 *   wrong kind, such as a number for a text. Not even a draft may hold them.
 */
export function validateFields(schema, fields, schemaOf = noSchemas) {
  const errors = {};
  const malformed = {};

  for (const [fieldName, fieldDef] of Object.entries(schema.fields)) {
    validateField(fieldName, fieldDef, fields[fieldName], errors, malformed, schemaOf);
  }
  checkHeadings('', schema.fields, fields, errors);

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    malformed,
  };
}

/**
 * Headings in a content field must be smaller than the one above it.
 * @param {string} prefix - Path of the item, with a dot, or '' for the block itself
 */
function checkHeadings(prefix, defs, values, errors) {
  for (const [name, def] of Object.entries(defs)) {
    if (def.type !== 'content' || !isContent(values[name])) continue;
    const above = levelAbove(def, values);
    if (hasLargeHeading(values[name], above)) {
      errors[prefix + name] ??= `Headings here must be smaller than the one above, which is Heading ${above}`;
    }
  }
}

/**
 * A text with `"nameFrom": "url"` can be left out if that link leads to a heading or page,
 * whose own name then shows. Nothing knows the name of another site.
 */
function checkNames(prefix, defs, values, errors) {
  for (const [name, { nameFrom }] of Object.entries(defs)) {
    const link = values[nameFrom];
    if (nameFrom && !values[name] && typeof link === 'string' && link && !/^\/(?!\/)/.test(link)) {
      errors[prefix + name] ??= 'Give this link a text, because it leads to another site';
    }
  }
}

/**
 * Validate one value against one field definition, recursing into `list` items
 * and `object` sub-fields. Nested errors are keyed by dotted path
 * ("items.0.heading") — the same path syntax `display.title` uses.
 *
 * @param {string} fieldName - Field name, or dotted path for a nested field
 * @param {Object} fieldDef  - The field definition from schema.json
 * @param {*}      value     - The value to validate
 * @param {Object} errors    - Accumulator, mutated in place
 * @param {Object} malformed - The same, see validateFields
 * @param {Function} schemaOf - See validateFields
 */
function validateField(fieldName, fieldDef, value, errors, malformed, schemaOf) {
  const refuse = (message) => {
    errors[fieldName] = message;
    malformed[fieldName] = message;
  };

  // Required check
  if (
    fieldDef.required &&
    (value === undefined || value === null || value === '')
  ) {
    errors[fieldName] = 'Required field is missing';
    return;
  }

  // A list that nobody has added to isn't stored at all, but is as empty as [].
  if (fieldDef.type === 'list' && fieldDef.minItems && !value) value = [];

  // Skip further checks if value is absent and not required. The editor sends
  // '' for a cleared control of any type (number, date, enum, ...).
  if (value === undefined || value === null || value === '') return;

  switch (fieldDef.type) {
    case 'text':
    case 'longText': {
      if (typeof value !== 'string') {
        refuse('Must be a string');
        break;
      }
      if (fieldDef.minLength && value.length < fieldDef.minLength) {
        errors[fieldName] = `Must be at least ${fieldDef.minLength} characters`;
      }
      if (fieldDef.maxLength && value.length > fieldDef.maxLength) {
        errors[fieldName] = `Must be at most ${fieldDef.maxLength} characters`;
      }
      if (fieldDef.pattern && !new RegExp(fieldDef.pattern).test(value)) {
        errors[fieldName] = fieldDef.patternError || 'Does not match required pattern';
      }
      break;
    }

    case 'url': {
      if (fieldDef.headings && isHeadingLink(value)) break;
      const message = `Choose a ${fieldDef.headings ? 'heading or page' : 'page'}, or enter a full address that starts with https://`;
      if (typeof value !== 'string') {
        refuse(message);
      } else if (!URL_VALUE.test(value)) {
        errors[fieldName] = message;
      } else if (fieldDef.pattern && !new RegExp(fieldDef.pattern).test(value)) {
        errors[fieldName] = fieldDef.patternError || 'Does not match required pattern';
      }
      break;
    }

    case 'richText': {
      if (typeof value !== 'string') {
        refuse('Must be a string');
      }
      break;
    }

    case 'content': {
      if (!isContent(value)) {
        refuse('Must be text and blocks');
      } else if (value.length === 0) {
        if (fieldDef.required) errors[fieldName] = 'Required field is missing';
      }
      if (errors[fieldName]) break;
      // Blocks are validated by their own schemas: "items.0.body.2.image".
      value.forEach(({ type, fields }, i) => {
        if (type === undefined) return;
        const blockSchema = schemaOf(type);
        if (!blockSchema) {
          refuse(`There is no block type "${type}"`);
        } else if (!fieldDef.allowedTypes.includes(type)) {
          errors[`${fieldName}.${i}`] = `"${blockSchema.label || type}" can't be used here`;
        } else {
          for (const [name, def] of Object.entries(blockSchema.fields)) {
            validateField(`${fieldName}.${i}.${name}`, def, fields[name], errors, malformed, schemaOf);
          }
        }
      });
      break;
    }

    case 'heading': {
      // Value is { text, level }; a bare string is accepted for back-compat.
      const text = typeof value === 'string' ? value : value.text;
      const level = typeof value === 'string' ? undefined : value.level;
      if (typeof text !== 'string') {
        refuse('Heading text must be a string');
        break;
      }
      if (fieldDef.required && text === '') {
        errors[fieldName] = 'Required field is missing';
        break;
      }
      if (fieldDef.minLength && text.length < fieldDef.minLength) {
        errors[fieldName] = `Must be at least ${fieldDef.minLength} characters`;
      }
      if (fieldDef.maxLength && text.length > fieldDef.maxLength) {
        errors[fieldName] = `Must be at most ${fieldDef.maxLength} characters`;
      }
      if (typeof value !== 'string' && !fieldDef.levels.includes(level)) {
        errors[fieldName] =
          `Level must be one of: ${fieldDef.levels.join(', ')}`;
      }
      break;
    }

    case 'number': {
      if (typeof value !== 'number') {
        refuse('Must be a number');
        break;
      }
      if (fieldDef.min !== undefined && value < fieldDef.min) {
        errors[fieldName] = `Must be at least ${fieldDef.min}`;
      }
      if (fieldDef.max !== undefined && value > fieldDef.max) {
        errors[fieldName] = `Must be at most ${fieldDef.max}`;
      }
      break;
    }

    case 'boolean': {
      if (typeof value !== 'boolean') {
        refuse('Must be a boolean');
      }
      break;
    }

    case 'enum': {
      if (!fieldDef.values.includes(value)) {
        errors[fieldName] = `Must be one of: ${fieldDef.values.join(', ')}`;
      }
      break;
    }

    case 'choices': {
      if (!Array.isArray(value)) {
        refuse('Must be a list of options');
      } else if (!value.every((v) => fieldDef.values.includes(v))) {
        errors[fieldName] = `Must only have: ${fieldDef.values.join(', ')}`;
      } else if (fieldDef.required && value.length === 0) {
        errors[fieldName] = 'Required field is missing';
      }
      break;
    }

    case 'reference': {
      if (typeof value !== 'string') {
        refuse('Must be a valid entry ID');
      }
      break;
    }

    case 'terms': {
      if (!Array.isArray(value) || !value.every((id) => typeof id === 'string')) {
        refuse('Must be a list of terms');
      } else if (fieldDef.required && value.length === 0) {
        errors[fieldName] = 'Required field is missing';
      } else if (fieldDef.maxItems && value.length > fieldDef.maxItems) {
        errors[fieldName] = `Must have at most ${plural(fieldDef.maxItems, 'term')}`;
      }
      break;
    }

    case 'table': {
      if (!isTable(value)) {
        refuse('Must be a table');
      } else if (isEmptyTable(value)) {
        if (fieldDef.required) errors[fieldName] = 'Required field is missing';
      } else {
        const problem = tableError(value);
        if (problem) errors[fieldName] = problem;
      }
      break;
    }

    case 'image': {
      if (typeof value !== 'string') {
        refuse('Must be an image from the media library');
      }
      break;
    }

    case 'composition': {
      if (!Array.isArray(value)) {
        refuse('Must be an array of rows');
        break;
      }
      for (let i = 0; i < value.length; i++) {
        if (!value[i].row || !Array.isArray(value[i].row)) {
          refuse(`Row ${i} must have a row array`);
          break;
        }
        if (value[i].background !== undefined && !isBackground(value[i].background)) {
          refuse(`Row ${i} has an unknown background`);
          break;
        }
        if (value[i].fullWidth !== undefined && value[i].fullWidth !== true) {
          refuse(`Row ${i} has a fullWidth other than true`);
          break;
        }
        for (const cell of value[i].row) {
          if (!cell.blockId || typeof cell.span !== 'number') {
            refuse(`Each cell must have blockId and span`);
            break;
          }
        }
      }
      break;
    }

    case 'date': {
      if (typeof value !== 'string') {
        refuse('Must be a valid date string');
      } else if (isNaN(Date.parse(value))) {
        errors[fieldName] = 'Must be a valid date string';
      }
      break;
    }

    case 'list': {
      if (!Array.isArray(value)) {
        refuse('Must be an array');
        break;
      }
      if (fieldDef.minItems && value.length < fieldDef.minItems) {
        errors[fieldName] =
          `Must have at least ${plural(fieldDef.minItems, 'item')}`;
      }
      if (fieldDef.maxItems && value.length > fieldDef.maxItems) {
        errors[fieldName] =
          `Must have at most ${plural(fieldDef.maxItems, 'item')}`;
      }
      // Each item is validated against `of` — the item's own field definition.
      if (fieldDef.of) {
        value.forEach((item, i) =>
          validateField(`${fieldName}.${i}`, fieldDef.of, item, errors, malformed, schemaOf),
        );
      }
      break;
    }

    case 'object': {
      if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        refuse('Must be an object');
        break;
      }
      for (const [subName, subDef] of Object.entries(fieldDef.fields || {})) {
        validateField(
          `${fieldName}.${subName}`,
          subDef,
          value[subName],
          errors,
          malformed,
          schemaOf,
        );
      }
      checkHeadings(`${fieldName}.`, fieldDef.fields || {}, value, errors);
      checkNames(`${fieldName}.`, fieldDef.fields || {}, value, errors);
      break;
    }
  }
}
