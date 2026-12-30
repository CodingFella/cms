// Lets the pieces stand up one by one, once most of the collage is in view.

import { revealOnce } from '/assets/js/reveal.js';

for (const pieces of document.querySelectorAll('.collage-pieces')) {
  revealOnce(pieces, { margin: '0px 0px -30% 0px' });
}
