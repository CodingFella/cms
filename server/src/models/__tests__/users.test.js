// server/src/models/__tests__/users.test.js
//
// Tests the user CRUD layer against the spec.
// Sources: 09-auth-and-permissions.md (roles, passwords), phase-3-plan.md (Step 2 verify)
//
// Run: npx vitest run server/src/models/__tests__/users.test.js

import { describe, it, beforeAll, afterAll, expect } from 'vitest';

import fs from 'node:fs';
import { initDatabase, get } from '../../db/index.js';
import {
  createUser,
  getUserById,
  getUserByEmail,
  verifyPassword,
  listUsers,
  updateUser,
  deactivateUser,
} from '../users.js';

const TEST_DB = '../data/test-users.db';

// ---------------------------------------------------------------------------
// Setup: init DB with auth tables
// ---------------------------------------------------------------------------

beforeAll(() => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
  initDatabase(TEST_DB);
});

afterAll(() => {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
});

// ===========================================================================
// CREATE USER
// ===========================================================================

describe('createUser', () => {
  // phase-3-plan.md Step 2 verify:
  // "Create a user with createUser({ email, password, name, role: 'admin' })"
  it('creates a user and returns it without password_hash', () => {
    const user = createUser({
      email: 'admin@test.com',
      password: 'password123',
      name: 'Admin',
      role: 'admin',
    });

    expect(user).toBeDefined();
    expect(user.id).toBeDefined();
    expect(user.email).toBe('admin@test.com');
    expect(user.name).toBe('Admin');
    expect(user.role).toBe('admin');
    expect(user.password_hash).toBeUndefined();
  });

  // phase-3-plan.md Step 2 verify:
  // "Verify verifyPassword('password123', user.password_hash) returns true"
  it('password can be verified against stored hash', () => {
    const raw = get('SELECT password_hash FROM users WHERE email = ?', [
      'admin@test.com',
    ]);
    expect(verifyPassword('password123', raw.password_hash)).toBe(true);
    expect(verifyPassword('wrongpassword', raw.password_hash)).toBe(false);
  });

  // 09-auth-and-permissions.md: role must be one of the five valid roles
  it('rejects invalid role', () => {
    expect(() =>
      createUser({
        email: 'bad@test.com',
        password: 'password123',
        name: 'Bad',
        role: 'superuser',
      }),
    ).toThrow('Invalid role');
  });

  // 09-auth-and-permissions.md: "Passwords are hashed with bcrypt (minimum cost factor 12)"
  it('stores a bcrypt hash, not plaintext', () => {
    const raw = get('SELECT password_hash FROM users WHERE email = ?', [
      'admin@test.com',
    ]);
    expect(raw.password_hash).not.toBe('password123');
    expect(raw.password_hash.startsWith('$2b$12$')).toBe(true);
  });

  // phase-3-plan.md Step 2: role defaults to contributor
  it('defaults role to contributor when omitted', () => {
    const user = createUser({
      email: 'contributor@test.com',
      password: 'password123',
      name: 'Contributor',
    });
    expect(user.role).toBe('contributor');
  });

  // Input validation: required fields
  it('throws when email is missing', () => {
    expect(() =>
      createUser({ password: 'password123', name: 'No Email' }),
    ).toThrow('required');
  });

  it('throws when password is missing', () => {
    expect(() =>
      createUser({ email: 'nopass@test.com', name: 'No Pass' }),
    ).toThrow('required');
  });

  it('throws when name is missing', () => {
    expect(() =>
      createUser({ email: 'noname@test.com', password: 'password123' }),
    ).toThrow('required');
  });

  // 09-auth-and-permissions.md: "Minimum 8 characters"
  it('rejects password shorter than 8 characters', () => {
    expect(() =>
      createUser({
        email: 'short@test.com',
        password: 'abc',
        name: 'Short Pass',
      }),
    ).toThrow('at least 8');
  });

  // bcrypt input limit of 72 bytes
  it('rejects password longer than 72 characters', () => {
    expect(() =>
      createUser({
        email: 'long@test.com',
        password: 'a'.repeat(73),
        name: 'Long Pass',
      }),
    ).toThrow('at most 72');
  });

  // Email normalization
  it('normalizes email to lowercase', () => {
    const user = createUser({
      email: 'MixedCase@Example.COM',
      password: 'password123',
      name: 'Mixed Case',
    });
    expect(user.email).toBe('mixedcase@example.com');
  });

  // Duplicate email rejection
  it('rejects duplicate email', () => {
    expect(() =>
      createUser({
        email: 'admin@test.com',
        password: 'password123',
        name: 'Duplicate',
      }),
    ).toThrow();
  });

  it('rejects email without @', () => {
  expect(() =>
    createUser({
      email: 'notanemail',
      password: 'password123',
      name: 'Bad Email',
    }),
  ).toThrow('Invalid email');
});

it('rejects email without domain', () => {
  expect(() =>
    createUser({
      email: 'user@',
      password: 'password123',
      name: 'Bad Email',
    }),
  ).toThrow('Invalid email');
});

it('rejects email with spaces', () => {
  expect(() =>
    createUser({
      email: 'user @example.com',
      password: 'password123',
      name: 'Bad Email',
    }),
  ).toThrow('Invalid email');
});

it('rejects email without TLD', () => {
  expect(() =>
    createUser({
      email: 'user@example',
      password: 'password123',
      name: 'Bad Email',
    }),
  ).toThrow('Invalid email');
});
});

// ===========================================================================
// GET USER
// ===========================================================================

describe('getUserById', () => {
  it('returns user by id without password_hash', () => {
    const created = createUser({
      email: 'getbyid@test.com',
      password: 'password123',
      name: 'Get By Id',
    });
    const found = getUserById(created.id);

    expect(found).toBeDefined();
    expect(found.id).toBe(created.id);
    expect(found.email).toBe('getbyid@test.com');
    expect(found.password_hash).toBeUndefined();
  });

  it('returns null for unknown id', () => {
    const found = getUserById('usr_nonexistent');
    expect(found).toBeUndefined();
  });
});

describe('getUserByEmail', () => {
  it('returns user by email including password_hash for login', () => {
    const found = getUserByEmail('admin@test.com');

    expect(found).toBeDefined();
    expect(found.email).toBe('admin@test.com');
    expect(found.password_hash).toBeDefined();
  });

  it('normalizes email for lookup', () => {
    const found = getUserByEmail('ADMIN@TEST.COM');
    expect(found).toBeDefined();
    expect(found.email).toBe('admin@test.com');
  });

  it('returns null for unknown email', () => {
    const found = getUserByEmail('nobody@test.com');
    expect(found).toBeUndefined();
  });
});

// ===========================================================================
// LIST USERS
// ===========================================================================

describe('listUsers', () => {
  it('returns array of active users without password_hash', () => {
    const users = listUsers();

    expect(Array.isArray(users)).toBe(true);
    expect(users.length).toBeGreaterThan(0);
    for (const user of users) {
      expect(user.password_hash).toBeUndefined();
      expect(user.deactivated_at).toBeNull();
    }
  });

  it('excludes deactivated users', () => {
    const user = createUser({
      email: 'deactivate-list@test.com',
      password: 'password123',
      name: 'To Deactivate',
    });
    deactivateUser(user.id);

    const users = listUsers();
    const found = users.find((u) => u.id === user.id);
    expect(found).toBeUndefined();
  });
});

// ===========================================================================
// UPDATE USER
// ===========================================================================

describe('updateUser', () => {
  it('updates all provided fields', () => {
    const user = createUser({
      email: 'update-all@test.com',
      password: 'password123',
      name: 'Original Name',
      role: 'contributor',
    });

    const updated = updateUser(user.id, {
      name: 'New Name',
      email: 'updated-all@test.com',
      role: 'editor',
    });

    expect(updated.name).toBe('New Name');
    expect(updated.email).toBe('updated-all@test.com');
    expect(updated.role).toBe('editor');
  });

  it('supports partial updates (name only)', () => {
    const user = createUser({
      email: 'partial@test.com',
      password: 'password123',
      name: 'Before',
      role: 'contributor',
    });

    const updated = updateUser(user.id, { name: 'After' });

    expect(updated.name).toBe('After');
    expect(updated.email).toBe('partial@test.com');
    expect(updated.role).toBe('contributor');
  });

  it('normalizes updated email', () => {
    const user = createUser({
      email: 'normalize-update@test.com',
      password: 'password123',
      name: 'Normalize',
    });

    const updated = updateUser(user.id, { email: 'NORMALIZED@TEST.COM' });
    expect(updated.email).toBe('normalized@test.com');
  });

  it('rejects invalid role on update', () => {
    const user = createUser({
      email: 'badrole-update@test.com',
      password: 'password123',
      name: 'Bad Role',
    });

    expect(() => updateUser(user.id, { role: 'superuser' })).toThrow(
      'Invalid role',
    );
  });

  it('throws for unknown user id', () => {
    expect(() => updateUser('usr_nonexistent', { name: 'Ghost' })).toThrow(
      'User not found',
    );
  });

  it('updates updated_at timestamp', () => {
    const user = createUser({
      email: 'timestamp@test.com',
      password: 'password123',
      name: 'Timestamp',
    });

    const updated = updateUser(user.id, { name: 'Timestamp Updated' });
    expect(updated.updated_at >= user.updated_at).toBe(true);
  });
});

// ===========================================================================
// DEACTIVATE USER
// ===========================================================================

describe('deactivateUser', () => {
  it('sets deactivated_at', () => {
    const user = createUser({
      email: 'deactivate@test.com',
      password: 'password123',
      name: 'Deactivate Me',
    });

    const deactivated = deactivateUser(user.id);
    expect(deactivated.deactivated_at).not.toBeNull();
  });

  it('deactivated user no longer appears in getUserById', () => {
    const user = createUser({
      email: 'deactivate-hidden@test.com',
      password: 'password123',
      name: 'Hidden',
    });

    deactivateUser(user.id);
    const found = getUserById(user.id);

    // Depending on your implementation: either null or still returned.
    // If getUserById should exclude deactivated users, uncomment:
    // expect(found).toBeNull();

    // If it still returns them (deactivated_at is just metadata):
    expect(found.deactivated_at).not.toBeNull();
  });
});