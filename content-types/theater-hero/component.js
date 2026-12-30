// Plays the video in the place of the photo and text, and fades out the cue to
// scroll. How things move is in assets/css/blocks/theater-hero.css.

import '/assets/js/cursor-badge.js';
import { playVideo, prepareOn } from '/assets/js/video-player.js';

const VIDEO_AFTER = 2000; // ms: the CSS has moved everything out of the way by then
const stacked = matchMedia('(width < 62rem)'); // the video covers only the photo, at once
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

for (const hero of document.querySelectorAll('.theater-hero')) {
  if (hero.querySelector('.theater-stage')) setUpVideo(hero);
  const cue = hero.querySelector('.theater-cue a');
  if (cue) fadeOut(cue);
  const buttons = hero.querySelector('.theater-buttons');
  if (buttons) markWrapped(buttons);
}

function setUpVideo(hero) {
  const stage = hero.querySelector('.theater-stage');
  const place = stage.querySelector('.theater-player');
  const close = stage.querySelector('.close-button');
  const { url, title, player: folder } = stage.dataset;
  let opener = null; // set while it is open
  let timer = null;

  function open({ currentTarget }) {
    if (opener) return reveal();
    opener = currentTarget;
    const isWanted = () => opener === currentTarget;
    const play = () => playVideo(place, { url, title, name: title, section: 'hero', folder, isWanted });
    // Not before it shows, or the sound starts while the photo is still there.
    if (stacked.matches || reducedMotion.matches) play();
    else timer = setTimeout(play, VIDEO_AFTER);

    hero.toggleAttribute('data-playing', true);
    setCovered(true);
    // Not on the button to close it, which would show an outline after a click.
    stage.focus({ preventScroll: true });
    reveal();
    document.addEventListener('keydown', onKey, true);
  }

  /** What is out of sight on wide screens can't have focus either. */
  function setCovered(isCovered) {
    hero.querySelector('.theater-photo').inert = isCovered;
    hero.querySelector('.theater-copy').inert = isCovered && !stacked.matches;
  }

  /** On a phone, the photo can be above the screen when the button below it is pressed. */
  function reveal() {
    const { top, bottom } = stage.getBoundingClientRect();
    if (top >= 0 && bottom <= innerHeight) return;
    if (stacked.matches) stage.scrollIntoView({ block: 'center', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  }

  function shut() {
    if (!opener) return;
    const button = opener;
    opener = null;
    clearTimeout(timer);
    place.replaceChildren(); // which also stops the sound
    hero.removeAttribute('data-playing');
    setCovered(false);
    document.removeEventListener('keydown', onKey, true);
    button.focus({ preventScroll: true });
  }

  // While the event comes down, a menu of the player is still open, and the first
  // Escape is for that.
  function onKey({ key, target }) {
    if (key !== 'Escape' || stage.querySelector('.media-menu-popup[data-open], .media-volume-popover-popup[data-open]')) return;
    if (hero.contains(target) || target === document.body) shut();
  }

  stacked.addEventListener('change', () => opener && setCovered(true));
  close.addEventListener('click', shut);
  for (const button of hero.querySelectorAll('.theater-play, button.theater-watch')) {
    button.addEventListener('click', open);
    prepareOn(button, folder);
  }
}

/** The cue is gone once the page has moved by half a window. */
function fadeOut(cue) {
  let start = null; // the page can open further down
  addEventListener(
    'scroll',
    () => {
      start ??= scrollY;
      const left = Math.max(0, 1 - Math.max(0, scrollY - start) / (innerHeight / 2));
      cue.style.opacity = left;
      cue.style.visibility = left ? '' : 'hidden';
    },
    { passive: true },
  );
}

/** Marks buttons that don't fit beside each other, which CSS can't tell. */
function markWrapped(row) {
  const update = () => {
    row.removeAttribute('data-wrapped');
    const tops = [...row.querySelectorAll('.btn')].filter((b) => b.offsetParent).map((b) => b.offsetTop);
    row.toggleAttribute('data-wrapped', new Set(tops).size > 1);
  };
  new ResizeObserver(update).observe(row.parentElement);
  document.fonts.ready.then(update);
}
