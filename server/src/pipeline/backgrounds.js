// src/pipeline/backgrounds.js
// The colors that can go behind the blocks of a page. A row of the page's body
// names one: { row: [...], background: 'light' }.

/** Class names by color. assets/css says what they look like. */
const CLASSES = {
  light: 'bg-light',
  'fog-light': 'bg-fog-light',
  'adobe-light': 'bg-adobe-light',
  dark: 'bg-dark',
  brand: 'bg-brand',
  accent: 'bg-accent',
};

/** What the editor calls them, and shows of them, unless site.config.json has `backgrounds`. */
const DEFAULTS = [
  { value: 'light', label: 'Light gray', color: '#f5f5f5' },
  { value: 'fog-light', label: 'Fog light', color: '#f0edea' },
  { value: 'adobe-light', label: 'Adobe light', color: '#faf5e6' },
  { value: 'dark', label: 'Dark', color: '#1a1a1a' },
  { value: 'brand', label: 'Brand color', color: '#2563eb' },
  { value: 'accent', label: 'Accent color', color: '#0f766e' },
];

export const isBackground = (value) => Object.hasOwn(CLASSES, value);

/** @returns {string|null} null for no background, or one that doesn't exist */
export const backgroundClass = (value) => (isBackground(value) ? CLASSES[value] : null);

/** @returns {{ value: string, label: string, color: string }[]} for the editor */
export const listBackgrounds = (siteConfig) => siteConfig?.backgrounds ?? DEFAULTS;
