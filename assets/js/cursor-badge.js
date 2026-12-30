// A label that follows the pointer over whatever has data-cursor, and says what a
// click does. Only decoration: the buttons under it have names of their own.
// A component.js that uses data-cursor imports this file.

const LABELS = { play: 'Play video', expand: 'Expand image', shuffle: '' };
// Font Awesome Free 6 (CC BY 4.0, https://fontawesome.com/license/free), in a square of 512
const SIGNS = {
  play: '<path transform="translate(64)" d="M73 39c-14.8-9.1-33.4-9.4-48.5-.9S0 62.6 0 80L0 432c0 17.4 9.4 33.4 24.5 41.9s33.7 8.1 48.5-.9L361 297c14.3-8.7 23-24.2 23-41s-8.7-32.2-23-41L73 39z"/>',
  expand: '<path d="M344 0L488 0c13.3 0 24 10.7 24 24l0 144c0 9.7-5.8 18.5-14.8 22.2s-19.3 1.7-26.2-5.2l-39-39-87 87c-9.4 9.4-24.6 9.4-33.9 0l-32-32c-9.4-9.4-9.4-24.6 0-33.9l87-87L327 41c-6.9-6.9-8.9-17.2-5.2-26.2S334.3 0 344 0zM168 512L24 512c-13.3 0-24-10.7-24-24L0 344c0-9.7 5.8-18.5 14.8-22.2s19.3-1.7 26.2 5.2l39 39 87-87c9.4-9.4 24.6-9.4 33.9 0l32 32c9.4 9.4 9.4 24.6 0 33.9l-87 87 39 39c6.9 6.9 8.9 17.2 5.2 26.2s-12.5 14.8-22.2 14.8z"/>',
  shuffle: '<path d="M403.8 34.4c12-5 25.7-2.2 34.9 6.9l64 64c6 6 9.4 14.1 9.4 22.6s-3.4 16.6-9.4 22.6l-64 64c-9.2 9.2-22.9 11.9-34.9 6.9s-19.8-16.6-19.8-29.6l0-32-32 0c-10.1 0-19.6 4.7-25.6 12.8L284 229.3 244 176l31.2-41.6C293.3 110.2 321.8 96 352 96l32 0 0-32c0-12.9 7.8-24.6 19.8-29.6zM164 282.7L204 336l-31.2 41.6C154.7 401.8 126.2 416 96 416l-64 0c-17.7 0-32-14.3-32-32s14.3-32 32-32l64 0c10.1 0 19.6-4.7 25.6-12.8L164 282.7zm274.6 188c-9.2 9.2-22.9 11.9-34.9 6.9s-19.8-16.6-19.8-29.6l0-32-32 0c-30.2 0-58.7-14.2-76.8-38.4L121.6 172.8c-6-8.1-15.5-12.8-25.6-12.8l-64 0c-17.7 0-32-14.3-32-32s14.3-32 32-32l64 0c30.2 0 58.7 14.2 76.8 38.4L326.4 339.2c6 8.1 15.5 12.8 25.6 12.8l32 0 0-32c0-12.9 7.8-24.6 19.8-29.6s25.7-2.2 34.9 6.9l64 64c6 6 9.4 14.1 9.4 22.6s-3.4 16.6-9.4 22.6l-64 64z"/>',
};
const COLORS = 6; // --cursor-1 and so on

const OVERLAP = 6; // the pointer rests on the lower edge
const EDGE = 12; // px that stay free at the sides of the window
const EASE = 0.22; // part of the way that it closes in each frame

// With a finger there is nothing to follow.
if (matchMedia('(hover: hover) and (pointer: fine)').matches) start();

function start() {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const badge = document.createElement('div');
  badge.className = 'cursor-badge';
  badge.setAttribute('aria-hidden', 'true');
  badge.innerHTML = '<svg class="icon" viewBox="0 0 512 512"></svg><span></span>';
  const [sign, label] = badge.children;
  document.body.append(badge);

  const pointer = { x: 0, y: 0 };
  const at = { x: 0, y: 0 };
  let size = { width: 0, height: 0, nose: 0 }; // nose: from its left side to the middle of the sign
  let target = null;
  let frame = 0;
  let color = 0;
  let hasMoved = false;

  function goal() {
    const above = pointer.y - size.height + OVERLAP;
    return {
      x: Math.max(EDGE, Math.min(pointer.x - size.nose, innerWidth - size.width - EDGE)),
      y: Math.min(above < EDGE ? pointer.y - 2 : above, innerHeight - size.height - EDGE),
    };
  }

  function place({ x, y }) {
    Object.assign(at, { x, y });
    badge.style.translate = `${Math.round(x)}px ${Math.round(y)}px`; // half pixels blur the text
  }

  function follow() {
    const { x, y } = goal();
    const ease = reducedMotion.matches ? 1 : EASE;
    place({ x: at.x + (x - at.x) * ease, y: at.y + (y - at.y) * ease });
    frame = target ? requestAnimationFrame(follow) : 0;
  }

  function setTarget(element) {
    const next = element?.closest?.('[data-cursor]') ?? null;
    if (next === target) return;
    target = next;
    badge.toggleAttribute('data-shown', !!next);
    if (!next) return;

    const { cursor } = next.dataset;
    sign.innerHTML = SIGNS[cursor] ?? '';
    label.textContent = LABELS[cursor] ?? '';
    color = (color + 1 + Math.floor(Math.random() * (COLORS - 1))) % COLORS; // never the same twice
    badge.style.background = `var(--cursor-${color + 1})`;
    const { offsetWidth: width, offsetHeight: height } = badge;
    size = { width, height, nose: width / 2 };
    if (label.textContent) size.nose = sign.getBoundingClientRect().width / 2 + parseFloat(getComputedStyle(badge).paddingLeft);
    place(goal());
    if (!frame) frame = requestAnimationFrame(follow);
  }

  const track = (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    hasMoved = true;
  };
  addEventListener('pointermove', track, { passive: true });
  addEventListener('pointerover', (event) => {
    track(event);
    setTarget(event.target);
  });
  addEventListener('pointerout', ({ relatedTarget }) => relatedTarget || setTarget(null));
  addEventListener('blur', () => setTarget(null));
  // The page can move under a pointer that stays where it is.
  addEventListener('scroll', () => hasMoved && setTarget(document.elementFromPoint(pointer.x, pointer.y)), {
    passive: true,
  });
}
