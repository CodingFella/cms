// The compiled CSS of the public site.

import { describe, expect, it } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import Handlebars from 'handlebars';
import postcss from 'postcss';
import { registerHelpers } from '../pipeline/helpers.js';
import { listBackgrounds } from '../pipeline/backgrounds.js';
import { compileStyles } from '../styles.js';
import { templateError } from '../types/schemaRules.js';

const SITE = new URL('../../../site.config.json', import.meta.url);
const TYPES = new URL('../../../content-types/', import.meta.url);

describe.each(['scu', undefined])('the CSS with theme %s', async (theme) => {
  const css = await compileStyles(theme);
  const root = postcss.parse(css);

  it('has the classes of templates, drivers and the grid', () => {
    expect(css).toContain('.aspect-3\\/2');
    expect(css).toContain('.text-center'); // rich-text-section/driver.js
    expect(css).toContain('.side\\:block'); // pipeline/composition.js
    for (let span = 1; span <= 12; span++) expect(css).toContain(`.col-span-${span} {`);
  });

  it('has every rule in a layer, because others would beat all classes', () => {
    const loose = root.nodes
      .filter((node) => node.type === 'rule' || ['media', 'supports'].includes(node.name))
      .map((node) => node.selector || `@${node.name} ${node.params}`);
    expect(loose).toEqual([]);
  });

  it('has a version in the address of each image, and none on another server', () => {
    const urls = [...css.matchAll(/url\(["']?([^"')]+)/g)].map(([, url]) => url);
    const images = urls.filter((url) => url.includes('/images/'));
    expect(images.length).toBeGreaterThan(0);
    for (const url of images) expect(url).toMatch(/^\/assets\/images\/.+\?v=[0-9a-f]{12}$/);
  });

  it('puts what the theme changes after the classes', () => {
    // The first mention of a layer decides its place.
    const names = root.nodes.filter(({ name }) => name === 'layer').flatMap(({ params }) => params.split(/,\s*/));
    const order = [...new Set(names)].filter((name) => name !== 'properties');
    expect(order).toEqual(['theme', 'base', 'components', 'utilities', 'site']);
  });
});

it('gives each theme its own values', async () => {
  const [scu, generic] = [await compileStyles('scu'), await compileStyles()];
  expect(scu).toContain('--color-bar: var(--santa-clara-red)');
  expect(generic).not.toContain('santa-clara');
});

it('has no block whose CSS changes another type, whose name is a class too', () => {
  const types = fs.readdirSync(TYPES);
  const blocks = new URL('../../../assets/css/blocks/', import.meta.url);
  for (const file of fs.readdirSync(blocks).filter((name) => types.includes(path.parse(name).name))) {
    const own = path.parse(file).name;
    const others = [];
    postcss.parse(fs.readFileSync(new URL(file, blocks), 'utf8')).walkRules(({ selector }) => {
      const names = [...selector.matchAll(/\.([a-z][\w-]*)/g)].map(([, name]) => name);
      if (names.some((name) => name !== own && types.includes(name))) others.push(selector);
    });
    expect({ file, others }).toEqual({ file, others: [] });
  }
});

it('has no template that puts a class together from a field, which Tailwind would miss', () => {
  // components.css has these itself.
  const fine = [/^bg-\{\{background\}\}$/, /^btn-\{\{#if style\}\}$/];
  const notClasses = /\b(id|for|style|href|\w*Id|aria-(controls|labelledby|describedby))="[^"]*"/g;
  for (const name of fs.readdirSync(TYPES)) {
    const file = new URL(`${name}/template.hbs`, TYPES);
    if (!fs.existsSync(file)) continue;
    const glued = fs.readFileSync(file, 'utf-8').replace(notClasses, '').match(/[\w:[\]-]+-\{\{(?!!)[^}]*\}\}/g) || [];
    expect(glued.filter((part) => !fine.some((rule) => rule.test(part))), name).toEqual([]);
  }
});

it('escapes the class of a heading', () => {
  registerHelpers();
  const render = Handlebars.compile('{{{renderHeading heading class=name}}}');
  const heading = { level: 'h3', text: 'A & B' };
  expect(render({ heading, name: 'mt-2' })).toBe('<h3 class="mt-2">A &amp; B</h3>');
  expect(render({ heading, name: '"><script>' })).not.toContain('<script>');
  expect(render({ heading })).toBe('<h3>A &amp; B</h3>');
});

it('accepts a partial that the template makes itself', () => {
  expect(templateError('{{#*inline "a"}}<p>{{x}}</p>{{/inline}}{{> a x="1"}}')).toBeNull();
  expect(templateError('{{> missing}}')).toContain('no partial named "missing"');
  expect(templateError('{{#> missing}}<p>A</p>{{/missing}}')).toContain('no partial named "missing"');
});

it('shows the backgrounds in the editor as they are on the site', async () => {
  const siteConfig = JSON.parse(fs.readFileSync(SITE, 'utf-8'));
  for (const [config, theme] of [[siteConfig, siteConfig.theme], [{}, undefined]]) {
    const root = postcss.parse(await compileStyles(theme));
    const values = {};
    root.walkDecls((decl) => {
      if (decl.prop.startsWith('--')) values[decl.prop] ??= decl.value;
      if (decl.prop === 'background' && /^\.bg-[\w-]+$/.test(decl.parent.selector)) values[decl.parent.selector] = decl.value;
    });
    for (const { value, color } of listBackgrounds(config)) {
      const found = values[`.bg-${value}`];
      expect(values[found?.match(/^var\((.*)\)$/)?.[1]] ?? found, value).toBe(color);
    }
  }
});

it('compiles the classes of a draft template without adding them to the site', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cms-draft-'));
  const file = path.join(dir, 'template.hbs');
  fs.writeFileSync(file, '<p class="pt-[123px]">Hi</p>');
  try {
    const before = await compileStyles('scu');
    const draft = await compileStyles('scu', file);
    expect(draft).toContain('123px');
    expect(before).not.toContain('123px');
    expect(await compileStyles('scu')).toBe(before);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
