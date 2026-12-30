// Plays an entrance once its block is on screen. The CSS hides or pauses things
// only under [data-reveal="waiting"], so without this script, or with motion
// turned off, everything is simply there.

/**
 * @param {Element} block
 * @param {{ watch?: Element, margin?: string }} [options] - `watch`: the part that has
 *   to be in view; `margin`: how far above the bottom of the window, as rootMargin
 */
export function revealOnce(block, { watch = block, margin = '0px 0px -5% 0px' } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  block.dataset.reveal = 'waiting';
  whenVisible(watch, margin, () => (block.dataset.reveal = 'shown'));
}

/** Calls back the first time something is in view. */
export function whenVisible(element, margin, callback) {
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
      observer.disconnect();
      callback();
    },
    { rootMargin: margin },
  );
  observer.observe(element);
}
