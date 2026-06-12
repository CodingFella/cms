// server/src/cli/seed-pages.js

import path from 'path';
import { fileURLToPath } from 'url';
import { initDatabase } from '../db/index.js';
import { loadAllTypes } from '../types/loader.js';
import { createEntry, approveEntry } from '../models/entries.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.resolve(__dirname, '../../../data/cms.db');
const CONTENT_TYPES_DIR = path.resolve(__dirname, '../../../content-types');

async function main() {
  initDatabase(DB_PATH);
  await loadAllTypes(CONTENT_TYPES_DIR);

  // Top-level pages
  const about = createEntry({ contentType: 'page', fields: { title: 'About' } });
  const services = createEntry({ contentType: 'page', fields: { title: 'Services' } });
  const portfolio = createEntry({ contentType: 'page', fields: { title: 'Portfolio' } });
  const shop = createEntry({ contentType: 'page', fields: { title: 'Shop' } });

  // About children
  const contact = createEntry({ contentType: 'page', fields: { title: 'Contact', parent: about.id } });
  const company = createEntry({ contentType: 'page', fields: { title: 'Company', parent: about.id } });
  const team = createEntry({ contentType: 'page', fields: { title: 'Team', parent: about.id } });

  // Services children
  const webDesign = createEntry({ contentType: 'page', fields: { title: 'Web Design', parent: services.id } });
  const consulting = createEntry({ contentType: 'page', fields: { title: 'Consulting', parent: services.id } });

  // Portfolio children
  const caseStudies = createEntry({ contentType: 'page', fields: { title: 'Case Studies', parent: portfolio.id } });
  const gallery = createEntry({ contentType: 'page', fields: { title: 'Gallery', parent: portfolio.id } });

  // Deeper nesting: About > Company > Leadership
  const leadership = createEntry({ contentType: 'page', fields: { title: 'Leadership', parent: company.id } });
  const careers = createEntry({ contentType: 'page', fields: { title: 'Careers', parent: company.id } });

  // Approve a few to test status filtering
  approveEntry(about.id);
  approveEntry(services.id);
  approveEntry(contact.id);

  console.log('Seeded pages:');
  console.log(`  About (${about.id}) → Contact, Company, Team`);
  console.log(`    Company (${company.id}) → Leadership, Careers`);
  console.log(`  Services (${services.id}) → Web Design, Consulting`);
  console.log(`  Portfolio (${portfolio.id}) → Case Studies, Gallery`);
  console.log(`  Shop (${shop.id})`);
}

main();