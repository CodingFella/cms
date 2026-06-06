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

  // 'this' is the object returned by each content type's driver.js
  Handlebars.registerHelper('renderComposition', function (fieldName, options) {
    const compositionData = this[fieldName];
    if (!compositionData || !Array.isArray(compositionData)) return '';
    return new Handlebars.SafeString(
      renderCompositionGrid(compositionData, options.data.root._context),
    );
  });
}
