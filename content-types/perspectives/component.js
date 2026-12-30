// Makes the row of cards go round. The cards are copied to both sides, and when
// the row comes to rest on a copy, it jumps to the same place among the real ones.
// Wide screens have arrows. Narrow ones show one card in the middle, with dots
// below, and turn a swipe into one step.

import { onScrollEnd, reportMove, watchScroll } from '/assets/js/analytics.js';

const COPIES = 2; // on each side
const FAR = 0.25; // of a card: a slow swipe has to go this far
const FAST = 0.4; // px per ms: a quick one doesn't
const LANDING = 380; // ms
const SLOP = 6; // px before it is clear whether a touch goes sideways

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const paged = matchMedia('(width < 62rem)');

for (const block of document.querySelectorAll('.perspectives')) {
  if (block.querySelectorAll('.perspective').length > 1) start(block);
}

function start(block) {
  const row = block.querySelector('.perspectives-row');
  const cards = [...row.children];
  const count = cards.length;
  const controls = block.querySelector('.perspectives-controls');
  const dots = [...block.querySelectorAll('.dot')];

  // Where the row starts again there is a space with a tile in it.
  const gap = document.createElement('li');
  gap.className = 'perspectives-gap';
  gap.setAttribute('aria-hidden', 'true');
  const set = [gap, ...cards];
  const copySet = () =>
    set.map((item) => {
      const copy = item.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true'); // but it can be clicked
      copy.querySelectorAll('a').forEach((link) => (link.tabIndex = -1));
      return copy;
    });
  row.prepend(gap);
  for (let i = 0; i < COPIES; i++) {
    row.prepend(...copySet());
    row.append(...copySet());
  }
  const all = [...row.children].filter((item) => item !== gap && !item.matches('.perspectives-gap'));

  // A card has a number: from 0 for the real ones, below that and from `count` for copies.
  let home = 0; // where the row is for card 0
  let period = 0; // how wide a set is
  let offsets = [];
  let current = 0;
  let target = null; // where an arrow is scrolling to
  let swipe = null;
  let landing = 0; // the frame of an animation, or 0
  let hasSwiped = false;
  let reported = 0;
  const takeScroll = watchScroll(row);

  const real = (card) => ((card % count) + count) % count;
  const leftOf = (card) => home + Math.floor(card / count) * period + offsets[real(card)];

  function measure() {
    period = all[(COPIES + 1) * count].offsetLeft - cards[0].offsetLeft;
    offsets = cards.map((card) => card.offsetLeft - cards[0].offsetLeft);
    const before = paged.matches
      ? (row.clientWidth - cards[0].offsetWidth) / 2
      : parseFloat(getComputedStyle(row).scrollPaddingInlineStart) || 0;
    home = cards[0].offsetLeft - before;
  }

  function cardAt(left) {
    let card = Math.floor((left - home) / period) * count - 1;
    while (leftOf(card + 1) - left < left - leftOf(card)) card++;
    return card;
  }

  /** Back among the real cards, unless one has focus: its outline would stay behind. */
  function wrap() {
    if (swipe || landing || row.contains(document.activeElement)) return;
    const left = row.scrollLeft;
    if (left < home - period / 2) row.scrollLeft = left + period;
    else if (left > home + period / 2) row.scrollLeft = left - period;
  }

  function mark(card = cardAt(row.scrollLeft)) {
    current = card;
    all.forEach((item, i) => item.toggleAttribute('data-current', paged.matches && i % count === real(card)));
    dots.forEach((dot, i) => dot.setAttribute('aria-current', i === real(card)));
  }

  function report(card, interaction) {
    takeScroll();
    const index = real(card);
    if (index === reported) return;
    reported = index;
    const title = cards[index].querySelector('.perspective-by b').textContent;
    reportMove({ name: 'faculty-perspectives', index, total: count, title, interaction });
  }

  function settle() {
    if (swipe || landing) return;
    const isOwn = target !== null;
    target = null;
    wrap();
    mark();
    const how = takeScroll();
    if (how && !isOwn) report(current, how);
  }

  /** One card on, from where a click before this one is still going to. */
  function step(by) {
    if (target === null) wrap();
    const card = cardAt(target ?? row.scrollLeft) + by;
    report(card, 'arrow');
    target = leftOf(card);
    row.scrollTo({ left: target, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  }

  /** Brings a card to the middle. Not by scrollTo, whose speed can't be set. */
  function land(card) {
    cancelAnimationFrame(landing);
    mark(card);
    const from = row.scrollLeft;
    const to = leftOf(card);
    const begin = performance.now();
    const frame = (now) => {
      const part = reducedMotion.matches ? 1 : Math.min(1, Math.max(0, now - begin) / LANDING);
      row.scrollLeft = from + (to - from) * (1 - (1 - part) ** 3);
      if (part < 1) {
        landing = requestAnimationFrame(frame);
      } else {
        landing = 0;
        settle();
      }
    };
    landing = requestAnimationFrame(frame);
  }

  row.addEventListener('pointerdown', (event) => {
    if (swipe || event.pointerType === 'mouse' || !paged.matches) return;
    cancelAnimationFrame(landing);
    landing = 0;
    target = null;
    wrap();
    mark();
    const { pointerId: id, clientX: x, clientY: y, timeStamp } = event;
    swipe = { id, x, y, left: row.scrollLeft, isSideways: false, moves: [[timeStamp, x]] };
  });

  row.addEventListener('pointermove', (event) => {
    if (event.pointerId !== swipe?.id) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    if (!swipe.isSideways) {
      if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        swipe = null; // it scrolls the page
        return;
      }
      swipe.isSideways = true;
      row.setPointerCapture(swipe.id);
    }
    row.scrollLeft = swipe.left - dx;
    remember(event);
  });

  /** The last 100 ms, for how fast it is when let go. */
  function remember({ timeStamp, clientX }) {
    const { moves } = swipe;
    moves.push([timeStamp, clientX]);
    while (moves.length > 2 && timeStamp - moves[0][0] > 100) moves.shift();
  }

  function release(event) {
    if (event.pointerId !== swipe?.id) return;
    remember(event);
    const { left, isSideways, moves } = swipe;
    swipe = null;
    if (!isSideways) return;
    hasSwiped = true;
    setTimeout(() => (hasSwiped = false));
    const [[t0, x0], [t1, x1]] = [moves[0], moves.at(-1)];
    const speed = t1 > t0 ? (x0 - x1) / (t1 - t0) : 0;
    const moved = row.scrollLeft - left;
    const isFar = Math.abs(moved) > FAR * offsets[1];
    const isFast = Math.abs(speed) > FAST && Math.sign(speed) === Math.sign(moved);
    const card = cardAt(left) + (event.type === 'pointerup' && (isFar || isFast) ? Math.sign(moved) : 0);
    report(card, 'swipe');
    land(card);
  }
  row.addEventListener('pointerup', release);
  row.addEventListener('pointercancel', release);

  // The end of a swipe is no click, and a card at the side first comes to the middle.
  row.addEventListener(
    'click',
    (event) => {
      const item = event.target.closest('.perspective');
      const card = item ? all.indexOf(item) - COPIES * count : null;
      if (!hasSwiped && (card === null || card === current || !paged.matches)) return;
      event.preventDefault();
      event.stopPropagation();
      if (hasSwiped) return;
      if (item.contains(document.activeElement)) document.activeElement.blur();
      report(card, 'tap');
      land(card);
    },
    true,
  );

  row.addEventListener('focusin', ({ target: link }) => {
    const card = all.indexOf(link.closest('.perspective')) - COPIES * count;
    if (paged.matches && link.matches(':focus-visible') && card !== current) land(card);
  });

  row.addEventListener(
    'scroll',
    () => {
      if (!landing) mark();
      // Someone who keeps scrolling would come to the end of the copies.
      const room = row.clientWidth;
      if (target === null && (row.scrollLeft < room || row.scrollLeft > row.scrollWidth - 2 * room)) wrap();
    },
    { passive: true },
  );
  onScrollEnd(row, settle);

  const [previous, next] = controls.children;
  previous.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  dots.forEach((dot, i) =>
    dot.addEventListener('click', () => {
      const card = current - real(current) + i;
      report(card, 'dot');
      land(card);
    }),
  );

  block.toggleAttribute('data-ready', true);
  controls.hidden = false;
  dots[0].parentElement.hidden = false;
  measure();
  row.scrollLeft = home;
  mark();

  // The same card stays in front when the sizes change.
  let widths = '';
  const observer = new ResizeObserver(() => {
    const now = `${row.clientWidth} ${cards[0].offsetWidth}`;
    if (now === widths) return;
    widths = now;
    cancelAnimationFrame(landing);
    landing = 0;
    swipe = null;
    target = null;
    const card = current;
    measure();
    row.scrollLeft = leftOf(card);
    mark(card);
  });
  observer.observe(row);
  observer.observe(cards[0]);
}
