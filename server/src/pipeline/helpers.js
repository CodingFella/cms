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

  Handlebars.registerHelper('renderComposition', function (fieldName) {
    const compositionData = this[fieldName];
    if (!compositionData) return '';
    // this._context is the block's context (carries mode) — must be merged in by renderBlock
    return new Handlebars.SafeString(
        renderCompositionGrid(compositionData, this._context)
    );
  });
}
