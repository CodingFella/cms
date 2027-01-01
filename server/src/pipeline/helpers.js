// server/src/pipeline/helpers.js
import Handlebars from 'handlebars';
import { renderCompositionGrid, renderContent } from './composition.js';
import { getMedia } from '../models/media.js';
import { stylesheetUrl } from '../styles.js';
import { socialLinks } from './social.js';
import { tableParts } from '../tables.js';

/**
 * Splits text around the first place where `part` is, and gives that the tags.
 * @param {{ text: string, tags?: [string, string] }[]} parts
 */
function wrapPart(parts, part, tags) {
  const wanted = String(part).trim();
  const index = wanted ? parts.findIndex((p) => !p.tags && p.text.includes(wanted)) : -1;
  if (index < 0) return parts;
  const { text } = parts[index];
  const at = text.indexOf(wanted);
  return [
    ...parts.slice(0, index),
    { text: text.slice(0, at) },
    { text: wanted, tags },
    { text: text.slice(at + wanted.length) },
    ...parts.slice(index + 1),
  ];
}

export function registerHelpers() {
  // {{formatDate publishDate}}, where `publishDate` is a date field: "May 31, 2026"
  const DATE = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
  // {{formatDate publishDate short=true}}: "Dec 31, 2026"
  const SHORT = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
  // {{formatDate effectiveDate monthOnly=true}}: "May 2026"
  const MONTH = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  Handlebars.registerHelper('formatDate', (value, { hash = {} } = {}) => {
    if (!value) return '';
    const date = new Date(String(value).slice(0, 10)); // midnight UTC, so format it there
    if (Number.isNaN(date.getTime())) return String(value);
    return (hash.monthOnly ? MONTH : hash.short ? SHORT : DATE).format(date);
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

  // {{#each (socialLinks links)}}: those that are complete, with `name`, `viewBox` and `path`
  Handlebars.registerHelper('socialLinks', (links) => socialLinks(links));

  // {{#with (tableParts table)}}, where `table` is a table field: its `columns` and `groups`
  Handlebars.registerHelper('tableParts', (table) => tableParts(table));

  Handlebars.registerHelper('json', (value) => {
    return new Handlebars.SafeString(JSON.stringify(value));
  });

  const HEADING_LEVELS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
  // {{{renderHeading heading}}}, where `heading` is a heading field. Options:
  //   class
  //   url    - makes the text a link; left out if it is empty
  //   italic - the part of the text to put in <i>, as the editor typed it
  //   mark   - a part to put in <span class="mark">
  // A part that isn't in the text changes nothing.
  Handlebars.registerHelper('renderHeading', (val, { hash = {} } = {}) => {
    if (!val) return '';
    const text = typeof val === 'string' ? val : val.text; // back-compat
    const level = HEADING_LEVELS.includes(val?.level) ? val.level : 'h2';
    let parts = [{ text: text || '' }];
    if (hash.italic) parts = wrapPart(parts, hash.italic, ['<i>', '</i>']);
    if (hash.mark) parts = wrapPart(parts, hash.mark, ['<span class="mark">', '</span>']);
    const esc = parts
      .map(({ text: part, tags: [open, close] = ['', ''] }) => open + Handlebars.escapeExpression(part) + close)
      .join('');
    const attribute = hash.class ? ` class="${Handlebars.escapeExpression(hash.class)}"` : '';
    const words = hash.url ? `<a href="${Handlebars.escapeExpression(hash.url)}">${esc}</a>` : esc;
    return new Handlebars.SafeString(`<${level}${attribute}>${words}</${level}>`);
  });

  // {{{renderImage photo}}}, where `photo` is an image field. Options:
  //   sizes   - how wide it is shown, as in <img sizes>; full width by default
  //   class
  //   loading - "eager" for an image at the top of the page, which the browser then
  //             also fetches before other images
  //   decorative - true for a picture behind other things, which screen readers skip
  // Renders nothing if there is no image, or it was deleted.
  Handlebars.registerHelper('renderImage', (id, { hash = {} } = {}) => {
    const media = getMedia(id);
    if (!media) return '';
    const attributes = {
      // Before `src`: a script that copies the image would otherwise load it at once.
      loading: hash.loading || 'lazy',
      class: hash.class,
      src: media.src,
      srcset: media.srcset,
      sizes: media.srcset && (hash.sizes || '100vw'),
      width: media.width,
      height: media.height,
      alt: hash.decorative ? '' : media.alt,
      fetchpriority: hash.loading === 'eager' ? 'high' : undefined,
    };
    const html = Object.entries(attributes)
      .filter(([, value]) => value !== undefined && value !== null)
      .map(([name, value]) => `${name}="${Handlebars.escapeExpression(value)}"`)
      .join(' ');
    return new Handlebars.SafeString(`<img ${html}>`);
  });

  // {{#if (eq look "beside" "round")}}: whether it is one of these
  Handlebars.registerHelper('eq', (value, ...others) => others.slice(0, -1).includes(value));

  // sizes=(photoSizes columns look photoSize): for a photo in shared/item-grid, with that
  // many columns at most. Narrow screens show fewer. The widths of photos beside text are
  // those of --photo-width in components.css.
  Handlebars.registerHelper('photoSizes', (columns, look, photoSize) => {
    if (look === 'beside') return `(min-width: 36rem) ${photoSize === 'large' ? '18rem' : '11.25rem'}, 35vw`;
    if (look === 'round') return '7.5rem';
    const count = Number(columns) || 1;
    return [
      count > 2 && `(min-width: 62rem) ${Math.round(100 / count)}vw`,
      count > 1 && '(min-width: 36rem) 50vw',
      '100vw',
    ]
      .filter(Boolean)
      .join(', ');
  });

  // {{#if (videoFile url)}}: the address of a video that a browser or player can
  // play, or nothing for any other address, such as a page on YouTube.
  Handlebars.registerHelper('videoFile', (link) => {
    try {
      const { protocol, pathname, href } = new URL(link);
      return protocol === 'https:' && /\.(m3u8|mp4)$/i.test(pathname) ? href : undefined;
    } catch {
      return undefined;
    }
  });

  // {{{renderContent body}}}, where `body` is a content field, also inside of a list:
  // its text and blocks
  Handlebars.registerHelper(
    'renderContent',
    (content, { data }) => new Handlebars.SafeString(renderContent(content, data.root._context)),
  );

  Handlebars.registerHelper('renderComposition', function (fieldName) {
    const compositionData = this[fieldName];
    if (!compositionData) return '';
    // this._context is the block's context (carries mode) — must be merged in by renderBlock
    return new Handlebars.SafeString(
        renderCompositionGrid(compositionData, this._context)
    );
  });
}
