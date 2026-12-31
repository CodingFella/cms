// src/styles.js
// Compiles the public site's CSS: the classes that templates use, and the CSS
// in assets/css/ around them. The editor's own styles are built by Vite.

import fs from 'fs';
import os from 'os';
import path from 'path';
import { createHash, randomUUID } from 'crypto';
import { fileURLToPath } from 'url';
import postcss from 'postcss';
import tailwind from '@tailwindcss/postcss';
import { PARTIALS_DIR, registerPartials } from './pipeline/partials.js';
import { getTypesDir, loadType } from './types/loader.js';

const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CSS_DIR = path.join(PROJECT_ROOT, 'assets', 'css');
const OUTPUT = path.join(CSS_DIR, 'build', 'site.css');

let theme; // undefined until startStyles
let version = '';
let current = ''; // the CSS as it was last built
let lastDraft = {}; // see draftStyles
let building = Promise.resolve();

/** The address of the compiled CSS. It changes with the CSS, so browsers never show an old one. */
export function stylesheetUrl() {
  return `/assets/css/build/site.css${version && `?v=${version}`}`;
}

/**
 * Adds a version to the addresses of images and fonts, which changes with the file, so
 * that browsers may keep them (see server.js). A font that isn't here is left alone.
 */
function addVersions(css) {
  return css.replace(/url\((["']?)(\/assets\/[^"')?#]+)\1\)/g, (all, quote, url) => {
    const file = path.join(PROJECT_ROOT, url);
    if (!fs.existsSync(file)) return all;
    return `url(${quote}${url}?v=${hash(fs.readFileSync(file))}${quote})`;
  });
}

const hash = (content) => createHash('sha256').update(content).digest('hex').slice(0, 12);

/**
 * Compile without writing anything.
 * @param {string} [name] - a theme in assets/css/themes/; the generic look without one
 * @param {string} [source] - another file with class names
 * @returns {Promise<string>}
 */
export async function compileStyles(name, source) {
  // A theme imports site.css itself, so either of them is a complete stylesheet.
  const from = name ? path.join(CSS_DIR, 'themes', `${name}.css`) : path.join(CSS_DIR, 'site.css');
  const plugin = tailwind({ base: PROJECT_ROOT, optimize: { minify: false } });
  const input = fs.readFileSync(from, 'utf-8') + (source ? `\n@source ${JSON.stringify(source)};\n` : '');
  // The plugin remembers what it made of a file by its path. Another name beside it
  // keeps the classes of `source` out of the site's own CSS.
  const address = source ? path.join(path.dirname(from), `draft-${hash(source)}.css`) : from;
  const { css } = await postcss([plugin]).process(input, { from: address });
  return addVersions(css);
}

async function build() {
  const css = await compileStyles(theme);
  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
  // In one step, so that nobody is served half a file.
  const temp = `${OUTPUT}.${randomUUID()}.tmp`;
  fs.writeFileSync(temp, css);
  fs.renameSync(temp, OUTPUT);
  version = hash(css);
  current = css;
  lastDraft = {};
}

/**
 * Compile for the first time.
 * @param {Object} siteConfig - its `theme` names a file in assets/css/themes/
 * @throws if the CSS can't be compiled
 */
export async function startStyles(siteConfig) {
  theme = siteConfig.theme ?? null;
  await build();
}

/**
 * Compile again after a template or the CSS has changed. When that fails, the
 * last CSS stays. Does nothing where startStyles hasn't run, such as in tests.
 */
export function refreshStyles() {
  if (theme === undefined) return building;
  building = building.then(build).catch((err) => {
    console.error('The CSS could not be compiled:', err.message);
  });
  return building;
}

/**
 * The site's CSS with the classes of a template that isn't saved yet.
 * @param {string} template
 * @returns {Promise<string|null>} null if the built CSS has all of them, or where
 *   startStyles hasn't run
 */
export async function draftStyles(template) {
  if (theme === undefined) return null;
  if (lastDraft.template === template) return lastDraft.css;

  // Tailwind looks for class names in files, so it gets the template as one.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-template-'));
  try {
    const file = path.join(dir, 'template.hbs');
    fs.writeFileSync(file, template);
    const css = await compileStyles(theme, file);
    lastDraft = { template, css: css === current ? null : css };
    return lastDraft.css;
  } catch (err) {
    // The preview still works without its newest classes.
    console.error('The CSS of a draft could not be compiled:', err.message);
    return null;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** While developing: pick up templates and CSS that are edited by hand. */
export function watchStyles() {
  const changed = new Set(); // types whose template has changed
  let timer;
  const refreshSoon = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const names = [...changed];
      changed.clear();
      for (const name of names) {
        await loadType(getTypesDir(), name).catch((err) => {
          console.error(`Failed to load content type "${name}":`, err.message);
        });
      }
      await refreshStyles();
    }, 100);
  };

  fs.watch(CSS_DIR, { recursive: true }, (event, file) => {
    if (file?.endsWith('.css') && !file.startsWith('build')) refreshSoon();
  });
  fs.watch(PARTIALS_DIR, () => {
    try {
      registerPartials();
    } catch (err) {
      console.error('The shared templates could not be read:', err.message);
    }
    refreshSoon();
  });
  fs.watch(getTypesDir(), { recursive: true }, (event, file) => {
    const [name, base] = (file || '').split(path.sep);
    // Dot folders are types still being written (see types/writer.js)
    if (base !== 'template.hbs' || name.startsWith('.')) return;
    changed.add(name);
    refreshSoon();
  });
}
