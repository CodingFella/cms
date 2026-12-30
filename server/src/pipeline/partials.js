// src/pipeline/partials.js
// HTML that several content types share, such as {{> shared/accordion}}.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Handlebars from 'handlebars';

export const PARTIALS_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../templates/shared/partials',
);

/** Register every file in templates/shared/partials/ as "shared/<file name>". */
export function registerPartials() {
  for (const file of fs.readdirSync(PARTIALS_DIR).filter((f) => f.endsWith('.hbs'))) {
    const source = fs.readFileSync(path.join(PARTIALS_DIR, file), 'utf-8');
    Handlebars.registerPartial(`shared/${path.basename(file, '.hbs')}`, source);
  }
}
