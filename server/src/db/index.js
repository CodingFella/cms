// server/src/db/index.js — database layer ONLY, no Express, no routes
import Database from 'better-sqlite3';
import { nanoid } from 'nanoid';
import fs from 'fs';
import path from 'path';

let db;

/**
 * Initialize the database: open the file, enable WAL, run migrations.
 * @param {string} filePath - path to the SQLite file
 */
export function initDatabase(filePath) {
  db = new Database(filePath);

  // allows readers and writers to operate at the same time without locking each other out
  // more info: https://sqlite.org/wal.html
  db.pragma('journal_mode = WAL');

  // REFERENCES clauses are not enforced by SQLite unless this is on
  db.pragma('foreign_keys = ON');

  // Run the migration files this database hasn't had yet, in order. Its
  // user_version is the number of the last one, so never edit a released file.
  const migrationsDir = new URL('./migrations', import.meta.url).pathname;
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const version = parseInt(file, 10);
    if (version <= db.pragma('user_version', { simple: true })) continue;
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
    db.transaction(() => {
      db.exec(sql);
      db.pragma(`user_version = ${version}`);
    })();
  }

  console.log(`Database initialized at ${filePath}`);
}

/**
 * Execute a statement (INSERT, UPDATE, DELETE).
 * @param {string} sql
 * @param {any[]} params
 * @returns {import('better-sqlite3').RunResult}
 */
export function run(sql, params = []) {
  return db.prepare(sql).run(...params);
}

/**
 * Retrieve a single row.
 * @param {string} sql
 * @param {any[]} params
 * @returns {object|undefined}
 */
export function get(sql, params = []) {
  return db.prepare(sql).get(...params);
}

/**
 * Retrieve all matching rows.
 * @param {string} sql
 * @param {any[]} params
 * @returns {object[]}
 */
export function all(sql, params = []) {
  return db.prepare(sql).all(...params);
}

/**
 * Generate a prefixed unique ID.
 * @param {string} prefix
 * @returns {string} e.g. "ent_a1b2c3d4e5f6"
 */
export function generateId(prefix = 'ent') {
  return `${prefix}_${nanoid()}`;
}

/**
 * better-sqlite function, allows for multiple queries to become atomic
 * bind lazily so db is guaranteed initialized
 * @param {object} fn 
 * @returns output of the transaction
 */
export function transaction(fn) {
  return (...args) => db.transaction(fn)(...args);
}
