// src/types/registry.js
// A simple in-memory store for loaded, validated content types.

/**
 * @typedef {Object} TypeDefinition
 * @property {string} id - Stable ID from content_types table (e.g. "ct_a1b2c3")
 * @property {string} name - Folder name / content type identifier (e.g. "hero")
 * @property {string} entryType - 'page' | 'link' | 'block' | 'layout' | 'container'
 * @property {Object} schema - Parsed schema.json
 * @property {Function} driver - The imported driver function (entry, context) => enrichedEntry
 * @property {Function} template - Compiled Handlebars template function
 * @property {string} agentsMd - Raw AGENTS.md content
 * @property {boolean} hasComponent - Whether component.js exists for this type
 */

// store types
/** @type {Map<string, TypeDefinition>} */
const types = new Map();

/**
 * Places type into the in-memory storage
 * @param {string} name - name of content type, e.g. "accordion"
 * @param {TypeDefinition} typeDefinition
 */
export function register(name, typeDefinition) {
  types.set(name, typeDefinition);
}

/**
 * Returns type definition based on the name of content type
 * @param {string} name - name of content type, e.g. "accordion"
 * @returns {TypeDefinition|undefined}
 */
export function getType(name) {
  return types.get(name);
}

/**
 * The schema of a type, or undefined for an unknown one
 * @param {string} name
 * @returns {Object|undefined}
 */
export const schemaOf = (name) => types.get(name)?.schema;

/**
 * Returns all type definitions stored in the types Map
 * @returns {TypeDefinition[]}
 */
export function getAllTypes() {
  return [...types.values()];
}

/**
 * Returns if the map contains content type with name
 * @param {string} name - name of content type, e.g. "accordion"
 * @returns {boolean}
 */
export function hasType(name) {
  return types.has(name);
}

/**
 * Returns type definition based on the id of content type
 * @param {string} id - id of content type (e.g. "ct_a1b2c3")
 * @returns {TypeDefinition|undefined}
 */
export function getTypeById(id) {
  return [...types.values()].find((t) => t.id === id);
}
