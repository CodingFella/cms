// src/validation.js
// Validate that entry fields match their content type schema

import { isBackground } from './pipeline/backgrounds.js';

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

/**
 * @param {Object} schema - The fields definition from schema.json
 * @param {Object} fields - The actual field values to validate
 * @returns {{ valid: boolean, errors: Object.<string, string> }}
 */
export function validateFields(schema, fields) {
  const errors = {};

  for (const [fieldName, fieldDef] of Object.entries(schema.fields)) {
    validateField(fieldName, fieldDef, fields[fieldName], errors);
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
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
 */
function validateField(fieldName, fieldDef, value, errors) {
  // Required check
  if (
    fieldDef.required &&
    (value === undefined || value === null || value === '')
  ) {
    errors[fieldName] = 'Required field is missing';
    return;
  }

  // Skip further checks if value is absent and not required. The editor sends
  // '' for a cleared control of any type (number, date, enum, ...).
  if (value === undefined || value === null || value === '') return;

  switch (fieldDef.type) {
    case 'text':
    case 'longText': {
      if (typeof value !== 'string') {
        errors[fieldName] = 'Must be a string';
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
      if (typeof value !== 'string' || !URL_VALUE.test(value)) {
        errors[fieldName] = 'Choose a page, or enter a full address that starts with https://';
      } else if (fieldDef.pattern && !new RegExp(fieldDef.pattern).test(value)) {
        errors[fieldName] = fieldDef.patternError || 'Does not match required pattern';
      }
      break;
    }

    case 'richText': {
      if (typeof value !== 'string') {
        errors[fieldName] = 'Must be a string';
      }
      break;
    }

    case 'heading': {
      // Value is { text, level }; a bare string is accepted for back-compat.
      const text = typeof value === 'string' ? value : value.text;
      const level = typeof value === 'string' ? undefined : value.level;
      if (typeof text !== 'string') {
        errors[fieldName] = 'Heading text must be a string';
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
        errors[fieldName] = 'Must be a number';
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
        errors[fieldName] = 'Must be a boolean';
      }
      break;
    }

    case 'enum': {
      if (!fieldDef.values.includes(value)) {
        errors[fieldName] = `Must be one of: ${fieldDef.values.join(', ')}`;
      }
      break;
    }

    case 'reference': {
      if (typeof value !== 'string') {
        errors[fieldName] = 'Must be a valid entry ID';
      }
      break;
    }

    case 'terms': {
      if (!Array.isArray(value) || !value.every((id) => typeof id === 'string')) {
        errors[fieldName] = 'Must be a list of terms';
      } else if (fieldDef.required && value.length === 0) {
        errors[fieldName] = 'Required field is missing';
      } else if (fieldDef.maxItems && value.length > fieldDef.maxItems) {
        errors[fieldName] = `Must have at most ${plural(fieldDef.maxItems, 'term')}`;
      }
      break;
    }

    case 'image': {
      if (typeof value !== 'string') {
        errors[fieldName] = 'Must be an image from the media library';
      }
      break;
    }

    case 'composition': {
      if (!Array.isArray(value)) {
        errors[fieldName] = 'Must be an array of rows';
        break;
      }
      for (let i = 0; i < value.length; i++) {
        if (!value[i].row || !Array.isArray(value[i].row)) {
          errors[fieldName] = `Row ${i} must have a row array`;
          break;
        }
        if (value[i].background !== undefined && !isBackground(value[i].background)) {
          errors[fieldName] = `Row ${i} has an unknown background`;
          break;
        }
        for (const cell of value[i].row) {
          if (!cell.blockId || typeof cell.span !== 'number') {
            errors[fieldName] = `Each cell must have blockId and span`;
            break;
          }
        }
      }
      break;
    }

    case 'date': {
      if (typeof value !== 'string' || isNaN(Date.parse(value))) {
        errors[fieldName] = 'Must be a valid date string';
      }
      break;
    }

    case 'list': {
      if (!Array.isArray(value)) {
        errors[fieldName] = 'Must be an array';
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
          validateField(`${fieldName}.${i}`, fieldDef.of, item, errors),
        );
      }
      break;
    }

    case 'object': {
      if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        errors[fieldName] = 'Must be an object';
        break;
      }
      for (const [subName, subDef] of Object.entries(fieldDef.fields || {})) {
        validateField(
          `${fieldName}.${subName}`,
          subDef,
          value[subName],
          errors,
        );
      }
      break;
    }
  }
}
