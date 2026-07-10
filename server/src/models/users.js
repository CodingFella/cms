// src/models/users.js

import { get, run, all, generateId } from '../db/index.js';
import { destroyUserSessions } from './sessions.js';
import bcrypt from 'bcrypt';

// =============================================================================
// Type Definitions
// =============================================================================

/**
 * @typedef {Object} User
 * @property {string} id
 * @property {string} email
 * @property {string} name
 * @property {string} role - One of: admin, developer, editor, contributor, viewer
 * @property {string} created_at
 * @property {string} updated_at
 * @property {string|null} deactivated_at
 */

const VALID_ROLES = ['admin', 'developer', 'editor', 'contributor', 'viewer'];

/**
 * Create and return a new user with a hashed password.
 * @param {Object} params
 * @param {string} params.email - User's email (will be normalized to lowercase).
 * @param {string} params.password - Plaintext password (8-72 chars). Hashed with bcrypt before storage.
 * @param {string} params.name - Display name.
 * @param {string} [params.role='contributor'] - One of: admin, developer, editor, contributor, viewer.
 * @returns {Object} The created user (without password_hash).
 * @throws {Error} If role is invalid or email already exists.
 */
export function createUser({ email, password, name, role = 'contributor' }) {
  if (!email || !password || !name) {
    throw new Error('Email, password, and name are required');
  }

  // Source - https://stackoverflow.com/a/9204568
  // Posted by C. Lee, modified by community. See post 'Timeline' for change history
  // Retrieved 2026-06-06, License - CC BY-SA 4.0

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!EMAIL_REGEX.test(email)) {
    throw new Error('Invalid email format');
  }

  if (password.length < 8) {
    throw new Error('Password must be at least 8 characters');
  }

  if (password.length > 72) {
    throw new Error('Password must be at most 72 characters');
  }

  if (!VALID_ROLES.includes(role)) {
    throw new Error(
      `Invalid role: ${role}. Must be one of: ${VALID_ROLES.join(', ')}`,
    );
  }

  const id = generateId('usr');
  const hash = bcrypt.hashSync(password, 12);

  const normalizedEmail = email.toLowerCase().trim();

  run(
    'INSERT INTO users (id, email, password_hash, name, role) VALUES (?, ?, ?, ?, ?)',
    [id, normalizedEmail, hash, name, role],
  );

  return getUserById(id);
}

/**
 * Return User with id, without password_hash
 * @param {string} id
 * @returns {User}
 */
export function getUserById(id) {
  const row = get(
    'SELECT id, email, name, role, created_at, updated_at, deactivated_at FROM users WHERE id = ?',
    [id],
  );

  return row;
}

/**
 * Return User with email, including password_hash (for login verification only).
 * @param {string} email
 * @returns {(User & { password_hash: string })|null}
 */
export function getUserByEmail(email) {
  const normalizedEmail = email.toLowerCase().trim();
  return get('SELECT * FROM users WHERE email = ?', [normalizedEmail]);
}

/**
 * Verify a plaintext password against a bcrypt hash.
 * @param {string} plaintext
 * @param {string} hash
 * @returns {boolean}
 */
export function verifyPassword(plaintext, hash) {
  return bcrypt.compareSync(plaintext, hash);
}

/**
 * List all active (non-deactivated) users.
 * @returns {User[]}
 */
export function listUsers() {
  return all(
    'SELECT id, email, name, role, created_at, updated_at, deactivated_at FROM users WHERE deactivated_at IS NULL',
  );
}

/**
 * Update a user's profile. Only provided fields are changed.
 * @param {string} id
 * @param {Object} params
 * @param {string} [params.name] - Updated display name.
 * @param {string} [params.email] - Updated email (will be normalized).
 * @param {string} [params.role] - Updated role.
 * @returns {User|null} The updated user.
 * @throws {Error} If role is invalid.
 */
export function updateUser(id, { name, email, role }) {
  const existing = getUserById(id);
  if (!existing) throw new Error(`User not found: ${id}`);

  if (role && !VALID_ROLES.includes(role)) {
    throw new Error(
      `Invalid role: ${role}. Must be one of: ${VALID_ROLES.join(', ')}`,
    );
  }

  const updatedName = name ?? existing.name;
  const updatedEmail = email ? email.toLowerCase().trim() : existing.email;
  const updatedRole = role ?? existing.role;

  const now = new Date().toISOString();

  run(
    'UPDATE users SET name = ?, email = ?, role = ?, updated_at = datetime(?) WHERE id = ?',
    [updatedName, updatedEmail, updatedRole, now, id],
  );

  return getUserById(id);
}

/**
 * Deactivate a user by setting deactivated_at and revoking all their sessions.
 * @param {string} id
 * @returns {User|null} The deactivated user.
 */
export function deactivateUser(id) {
  const now = new Date().toISOString();
  run('UPDATE users SET deactivated_at = ?, updated_at = ? WHERE id = ?', [
    now,
    now,
    id,
  ]);
  destroyUserSessions(id);

  return getUserById(id);
}
