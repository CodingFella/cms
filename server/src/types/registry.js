// src/types/registry.js
// A simple in-memory store for loaded, validated content types.

/**
 * Type definitions are stored in this shape:
 * {
 *  name: 'accordion',
 *  schema: { [parsed schema.json]  },
 *  driver: [the imported driver function],
 *  template: [compiled Handlebars template function],
 *  claudeMd: '...',

 * }
 */

// store types
const types = new Map();

/**
 * Places type into the in-memory storage
 * @param {string} name - name of content type, e.g. "accordion"
 * @param {object} typeDefinition - full object of type, shape detailed at top of file
 */
export function register(name, typeDefinition) {
  types.set(name, typeDefinition);
}

/**
 * Returns type definition based on the name of content type
 * @param {string} name - name of content type, e.g. "accordion"
 * @returns {object} full type object from name given
 */
export function getType(name) {
  return types.get(name);
}

/**
 * Returns all type definitions stored in the types Map
 * @returns list of typeDefinitions
 */
export function getAllTypes() {
  return [...types.values()];
}

/**
 * Returns if the map contains content type with name
 * @param {string} name - name of content type, e.g. "accordion"
 * @returns boolean if types contains content type with name
 */
export function hasType(name) {
  return types.has(name);
}

/**
 * Returns type definition based on the id of content type
 * @param {string} id - id of content type
 * @returns object of type definition
 */
export function getTypeById(id) {
  return [...types.values()].find(t => t.id === id);
}