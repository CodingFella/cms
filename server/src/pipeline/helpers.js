// server/src/pipeline/helpers.js
import Handlebars from 'handlebars';
import { renderCompositionGrid } from './composition.js';
import { getMedia } from '../models/media.js';
import { stylesheetUrl } from '../styles.js';

export function registerHelpers() {
  // {{formatDate publishDate}}, where `publishDate` is a date field: "May 31, 2026"
  const DATE = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
  Handlebars.registerHelper('formatDate', (value) => {
    if (!value) return '';
    const date = new Date(String(value).slice(0, 10)); // midnight UTC, so format it there
    return Number.isNaN(date.getTime()) ? String(value) : DATE.format(date);
  });

  // The address of the site's CSS, for the layout's <head>
  Handlebars.registerHelper('stylesheet', () => stylesheetUrl());

  // {{useScript "accordion"}} loads that type's component.js on the page, for
  // shared HTML that needs it. Prints nothing.
  Handlebars.registerHelper('useScript', (name, { data }) => {
    data.root._context?.components?.add(name);
    return '';
  });

  // {{#each (completeLinks buttons)}}: those with both a label and an address, so
  // that a half-filled one never shows
  Handlebars.registerHelper('completeLinks', (links) =>
    (Array.isArray(links) ? links : []).filter(({ label, url }) => label && url),
  );

  Handlebars.registerHelper('json', (value) => {
    return new Handlebars.SafeString(JSON.stringify(value));
  });

  const HEADING_LEVELS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
  // {{{renderHeading heading}}}, where `heading` is a heading field. Option: class
  Handlebars.registerHelper('renderHeading', (val, { hash = {} } = {}) => {
    if (!val) return '';
    const text = typeof val === 'string' ? val : val.text; // back-compat
    const level = HEADING_LEVELS.includes(val?.level) ? val.level : 'h2';
    const esc = Handlebars.escapeExpression(text || '');
    const attribute = hash.class ? ` class="${Handlebars.escapeExpression(hash.class)}"` : '';
    return new Handlebars.SafeString(`<${level}${attribute}>${esc}</${level}>`);
  });

  // {{{renderImage photo}}}, where `photo` is an image field. Options:
  //   sizes   - how wide it is shown, as in <img sizes>; full width by default
  //   class
  //   loading - "eager" for an image at the top of the page
  // Renders nothing if there is no image, or it was deleted.
  Handlebars.registerHelper('renderImage', (id, { hash = {} } = {}) => {
    const media = getMedia(id);
    if (!media) return '';
    const attributes = {
      class: hash.class,
      src: media.src,
      srcset: media.srcset,
      sizes: media.srcset && (hash.sizes || '100vw'),
      width: media.width,
      height: media.height,
      alt: media.alt,
      loading: hash.loading || 'lazy',
    };
    const html = Object.entries(attributes)
      .filter(([, value]) => value !== undefined && value !== null)
      .map(([name, value]) => `${name}="${Handlebars.escapeExpression(value)}"`)
      .join(' ');
    return new Handlebars.SafeString(`<img ${html}>`);
  });

  Handlebars.registerHelper('renderComposition', function (fieldName) {
    const compositionData = this[fieldName];
    if (!compositionData) return '';
    // this._context is the block's context (carries mode) — must be merged in by renderBlock
    return new Handlebars.SafeString(
        renderCompositionGrid(compositionData, this._context)
    );
  });
}
