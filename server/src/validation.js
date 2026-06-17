// src/validation.js
// Validate that entry fields match their content type schema

export class ValidationError extends Error {
  constructor(errors) {
    super('Validation failed');
    this.name = 'ValidationError';
    this.fieldErrors = errors;
  }
}

/**
 * @param {Object} schema - The fields definition from schema.json
 * @param {Object} fields - The actual field values to validate
 * @returns {{ valid: boolean, errors: Object.<string, string> }}
 */
export function validateFields(schema, fields) {
  const errors = {};

  for (const [fieldName, fieldDef] of Object.entries(schema.fields)) {
    const value = fields[fieldName];

    // Required check
    if (
      fieldDef.required &&
      (value === undefined || value === null || value === '')
    ) {
      errors[fieldName] = 'Required field is missing';
      continue;
    }

    // Skip further checks if value is absent and not required
    if (value === undefined || value === null) continue;

    switch (fieldDef.type) {
      case 'text':
      case 'longText': {
        if (typeof value !== 'string') {
          errors[fieldName] = 'Must be a string';
          break;
        }
        if (fieldDef.minLength && value.length < fieldDef.minLength) {
          errors[fieldName] =
            `Must be at least ${fieldDef.minLength} characters`;
        }
        if (fieldDef.maxLength && value.length > fieldDef.maxLength) {
          errors[fieldName] =
            `Must be at most ${fieldDef.maxLength} characters`;
        }
        if (fieldDef.pattern && !new RegExp(fieldDef.pattern).test(value)) {
          errors[fieldName] = `Does not match required pattern`;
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
          errors[fieldName] = `Level must be one of: ${fieldDef.levels.join(', ')}`;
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
        }
        break;
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
