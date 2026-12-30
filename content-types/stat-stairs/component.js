// Lets the cards pop up, the lowest first, once the bottom of the stairs is in view.

import { revealOnce } from '/assets/js/reveal.js';

for (const steps of document.querySelectorAll('.stat-steps')) {
  revealOnce(steps, { watch: steps.lastElementChild });
}
