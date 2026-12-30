// Lets the shapes behind the buttons slide in once the band is in view.

import { revealOnce } from '/assets/js/reveal.js';

for (const band of document.querySelectorAll('.next-steps')) {
  revealOnce(band, { margin: '0px 0px -25% 0px' });
}
