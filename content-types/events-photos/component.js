// Gets the events from LiveWhale, moves the mosaic a view at a time, and opens
// its photos in full size.

import '/assets/js/cursor-badge.js';
import { onScrollEnd, reportMove, watchScroll } from '/assets/js/analytics.js';

const SLACK = 2; // px: a strip often stops a little before its own end
const TIMEOUT = 10_000;

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const narrow = matchMedia('(width < 62rem)');
const phone = matchMedia('(width < 48rem)');

for (const block of document.querySelectorAll('.events-photos')) {
  arrange(block.querySelector('.life-grid'));
  const list = block.querySelector('.life-list');
  if (list) showEvents(list);
  const photos = block.querySelector('.life-photos');
  if (photos) {
    setUpStrip(photos);
    setUpLightbox(photos);
  }
}

/** Below each other, the photos come before the events. The DOM changes, not only the look. */
function arrange(grid) {
  const [heading, button, events, photos] = ['heading', 'button', 'events', 'photos'].map((part) =>
    grid.querySelector(`.life-${part}`),
  );
  const update = () => {
    let order = [heading, button, events, photos];
    if (phone.matches) order = [heading, photos, button, events];
    else if (narrow.matches) order = [heading, button, photos, events];
    grid.append(...order.filter(Boolean));
  };
  if (narrow.matches) update();
  narrow.addEventListener('change', update);
  phone.addEventListener('change', update);
}

// --- Events ----------------------------------------------------------------

async function showEvents(list) {
  const template = list.parentElement.querySelector('template');
  list.setAttribute('aria-busy', 'true');
  try {
    const res = await fetch(list.dataset.widget, { signal: AbortSignal.timeout(TIMEOUT) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    // Only its text and links are used, never its HTML.
    const page = new DOMParser().parseFromString(await res.text(), 'text/html');
    const cards = [...page.querySelectorAll('.event-card')];
    if (!cards.length) throw new Error('there are no events');
    list.append(...cards.map((card) => eventItem(card, template)));
  } catch (err) {
    console.warn(`No events from ${list.dataset.widget}: ${err.message}`);
    const note = document.createElement('p');
    note.textContent = 'No events to show right now.';
    list.replaceWith(note);
  }
  list.removeAttribute('aria-busy');
}

function eventItem(card, template) {
  const text = (selector) => card.querySelector(selector)?.textContent.trim().replace(/\s+/g, ' ') ?? '';
  const item = template.content.cloneNode(true);
  const values = {
    day: text('.event-date span'),
    month: text('.event-month'),
    weekday: text('.event-day'),
    name: text('.event-name'),
    time: text('.event-time'),
    place: text('.event-location'),
  };
  for (const [name, value] of Object.entries(values)) {
    const part = item.querySelector(`[data-part="${name}"]`);
    part.textContent = value;
    if (!value) part.closest('.life-detail')?.remove();
  }
  const { href } = card.querySelector('a.event-name') ?? {};
  if (/^https?:/.test(href)) item.querySelector('a').href = href;
  return item;
}

// --- The mosaic ------------------------------------------------------------

function setUpStrip(photos) {
  const strip = photos.querySelector('.life-mosaic');
  const next = photos.querySelector('.life-next');
  const label = next.querySelector('.sr-only');
  const progress = photos.querySelector('.life-progress');
  const takeScroll = watchScroll(strip);
  let isPressed = false;
  let reported = 0;
  let frame = 0;

  const travel = () => strip.scrollWidth - strip.clientWidth;
  const isAtEnd = () => strip.scrollLeft >= travel() - SLACK;

  /** The left side of the first photo that is cut off on the right, so that none is skipped. */
  function nextLeft() {
    const right = strip.scrollLeft + strip.clientWidth;
    const cutOff = [...strip.children]
      .filter((item) => item.offsetLeft > strip.scrollLeft + SLACK && item.offsetLeft + item.offsetWidth > right + SLACK)
      .map((item) => item.offsetLeft);
    return cutOff.length ? Math.min(...cutOff) : travel();
  }

  function draw() {
    frame = 0;
    const canScroll = travel() > SLACK;
    next.hidden = progress.hidden = !canScroll;
    if (!canScroll) return;
    progress.style.setProperty('--seen', Math.min(1, Math.max(0, strip.scrollLeft / travel())));
    progress.style.setProperty('--visible', strip.clientWidth / strip.scrollWidth);
    next.toggleAttribute('data-back', isAtEnd());
    label.textContent = isAtEnd() ? 'Back to the first photos' : 'See more photos';
  }
  const redraw = () => (frame ||= requestAnimationFrame(draw));

  strip.addEventListener('scroll', redraw, { passive: true });
  new ResizeObserver(redraw).observe(strip);
  next.addEventListener('click', () => {
    isPressed = true;
    strip.scrollTo({ left: isAtEnd() ? 0 : nextLeft(), behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  });

  onScrollEnd(strip, () => {
    const how = takeScroll();
    const interaction = isPressed ? 'arrow' : how;
    isPressed = false;
    if (!interaction || travel() <= SLACK) return;
    const percent = Math.round(Math.min(1, Math.max(0, strip.scrollLeft / travel())) * 100);
    if (percent === reported) return;
    reported = percent;
    reportMove({ name: 'photo-gallery', percent, interaction });
  });
}

// --- Full size -------------------------------------------------------------

function setUpLightbox(photos) {
  const dialog = photos.querySelector('.lightbox');
  const figure = dialog.querySelector('figure');
  const caption = dialog.querySelector('figcaption');
  const current = dialog.querySelector('[data-part="current"]');
  const buttons = [...photos.querySelectorAll('.life-open')];
  let image = dialog.querySelector('img');
  let index = 0;
  let latest = 0; // so that only the newest photo is shown
  let isLoading = false;

  dialog.querySelector('[data-part="total"]').textContent = buttons.length;

  /** Makes the caption as wide as the photo. That can make the photo smaller again,
      so it goes on until nothing changes. */
  function measure() {
    figure.style.removeProperty('--photo-width');
    let last = -1;
    for (let pass = 0; pass < 5; pass++) {
      const { width } = image.getBoundingClientRect();
      if (Math.abs(width - last) < 1) return;
      last = width;
      figure.style.setProperty('--photo-width', `${width}px`);
    }
  }

  /** The next photo is loaded first, and then takes the place of the other with its caption. */
  async function show(wanted) {
    index = (wanted + buttons.length) % buttons.length;
    const button = buttons[index];
    const photo = button.querySelector('img');
    const next = new Image();
    next.alt = photo.alt;
    next.width = photo.getAttribute('width');
    next.height = photo.getAttribute('height');
    next.fetchPriority = 'high';
    next.sizes = '90vw';
    if (photo.srcset) next.srcset = photo.srcset;
    next.src = photo.src;
    const ticket = ++latest;
    if (!next.complete) setLoading(true);
    await next.decode().catch(() => {});
    if (ticket !== latest) return;
    image.replaceWith(next);
    image = next;
    caption.textContent = button.dataset.caption;
    current.textContent = index + 1;
    measure();
    setLoading(false);
  }

  function setLoading(value) {
    if (value === isLoading) return;
    isLoading = value;
    dialog.toggleAttribute('data-loading', value);
    if (!value) return dialog.querySelector('.video-spinner')?.remove();
    const spinner = document.createElement('span');
    spinner.className = 'video-spinner';
    dialog.append(spinner);
  }

  buttons.forEach((button, i) =>
    button.addEventListener('click', () => {
      setLoading(true);
      dialog.showModal();
      show(i);
      dialog.focus(); // not the first button, which would show an outline after a click
    }),
  );
  dialog.querySelector('.lightbox-previous').addEventListener('click', () => show(index - 1));
  dialog.querySelector('.lightbox-next').addEventListener('click', () => show(index + 1));
  dialog.querySelector('.close-button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', ({ key }) => {
    if (key === 'ArrowLeft') show(index - 1);
    if (key === 'ArrowRight') show(index + 1);
  });
  dialog.addEventListener('click', ({ target }) => target === dialog && dialog.close());
  dialog.addEventListener('close', () => {
    latest++;
    setLoading(false);
  });
  addEventListener('resize', () => dialog.open && measure());
}
