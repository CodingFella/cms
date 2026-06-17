// server/src/pipeline/helpers.js
import Handlebars from 'handlebars';
import { renderCompositionGrid } from './composition.js';

export function registerHelpers() {
  Handlebars.registerHelper('formatDate', (dateStr) => {
    if (!dateStr) return '';
    return String(dateStr);
  });

  Handlebars.registerHelper('json', (value) => {
    return new Handlebars.SafeString(JSON.stringify(value));
  });

  const HEADING_LEVELS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
  Handlebars.registerHelper('renderHeading', (val) => {
    if (!val) return '';
    const text = typeof val === 'string' ? val : val.text; // back-compat
    const level = HEADING_LEVELS.includes(val?.level) ? val.level : 'h2';
    const esc = Handlebars.escapeExpression(text || '');
    return new Handlebars.SafeString(`<${level}>${esc}</${level}>`);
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
