// src/cli/create-admin.js

import path from 'path';
import { fileURLToPath } from 'url';

import { initDatabase } from '../db/index.js';
import { createUser, listUsers } from '../models/users.js';
import { createInterface } from 'readline';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.resolve(__dirname, '../../../data/cms.db');

const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((resolve) => rl.question(q, resolve));

async function main() {
  initDatabase(DB_PATH);

  const users = listUsers();
  if (users.length > 0) {
    console.error(
      'Users already exist. This script only works on a fresh install.',
    );
    rl.close();
    process.exit(1);
  }

  console.log('Create your admin account:\n');

  const email = await ask('Email: ');
  const name = await ask('Name: ');

  // TODO: mask password input in future
  const password = await ask('Password (min 8 chars): ');
  const confirm = await ask('Confirm password: ');

  if (password !== confirm) {
    console.error('\nPasswords do not match.');
    rl.close();
    process.exit(1);
  }

  try {
    const user = createUser({ email, password, name, role: 'admin' });
    console.log(`\nAdmin created: ${user.email} (${user.id})`);
  } catch (err) {
    console.error(`\nFailed to create admin: ${err.message}`);
    process.exit(1);
  }

  rl.close();
}

main();
