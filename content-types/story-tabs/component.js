// Tabs with a pile of stories in each. Wide screens have tabs and arrows, tablets
// also dots. On phones each tab is a row that opens, onto cards to swipe through
// with one place for their texts below. A video plays on its card.

import '/assets/js/cursor-badge.js';
import { onScrollEnd, reportMove, watchScroll } from '/assets/js/analytics.js';
import { playVideo, prepareOn } from '/assets/js/video-player.js';

const SWIPE = 48; // px

const phone = matchMedia('(width < 48rem)');
const tablet = matchMedia('(48rem <= width < 67.5rem)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// The CSS only has the tabs for browsers that know this question.
if (matchMedia('(scripting: enabled)').matches) {
  for (const block of document.querySelectorAll('.story-tabs')) start(block);
}

function start(block) {
  const tabs = [...block.querySelectorAll('.story-tab')];
  const stage = block.querySelector('.story-stage');
  const count = block.querySelector('.story-count');
  const status = block.querySelector('.story-status');
  const controls = block.querySelector('.story-controls');
  const folder = block.dataset.player;
  let current = 0;
  let playing = null; // { button, place }

  const decks = [...block.querySelectorAll('.story-panel')].map((panel, tab) => {
    const reel = panel.querySelector('.story-deck');
    const stories = [...reel.children];
    return {
      panel,
      tab,
      reel,
      stories,
      texts: stories.map((story) => story.querySelector('.story-text')),
      toggle: panel.querySelector('.story-toggle'),
      fold: panel.querySelector('.story-fold'),
      captions: null, // the place for the texts on phones
      dots: [],
      index: 0,
      reported: 0,
    };
  });

  function report(deck, interaction) {
    if (deck.index === deck.reported) return;
    deck.reported = deck.index;
    reportMove({
      name: 'community-spotlight',
      group: tabs[deck.tab].textContent.trim(),
      index: deck.index,
      total: deck.stories.length,
      title: deck.texts[deck.index].dataset.name,
      interaction,
      layout: phone.matches ? 'mobile' : tablet.matches ? 'tablet' : 'desktop',
    });
  }

  // --- Videos

  function stop() {
    playing?.place.replaceWith(playing.button);
    playing = null;
  }

  async function play(button) {
    stop();
    const place = document.createElement('div');
    place.className = 'story-player';
    const mine = (playing = { button, place });
    const image = button.querySelector('img');
    if (image) place.style.backgroundImage = `url("${image.currentSrc || image.src}")`;
    button.replaceWith(place);
    const player = await playVideo(place, {
      url: button.dataset.video,
      title: button.dataset.title,
      section: 'community-spotlight',
      poster: image?.currentSrc,
      folder,
      isWanted: () => playing === mine,
    });
    player?.focus({ preventScroll: true });
  }

  for (const button of block.querySelectorAll('.story-play')) {
    prepareOn(button, folder);
    button.addEventListener('click', () => play(button));
  }

  // --- Which story is in front

  function paint(deck) {
    const { stories, index, dots } = deck;
    stories.forEach((story, i) => {
      story.toggleAttribute('data-active', i === index);
      deck.texts[i].toggleAttribute('data-active', i === index);
      story.inert = i !== index && !phone.matches; // phones can swipe to all of them
      story.style.setProperty('--depth', (i - index + stories.length) % stories.length);
      dots[i].setAttribute('aria-current', i === index);
    });
    fit(deck);
    if (deck !== decks[current]) return;
    count.firstElementChild.textContent = index + 1;
    count.lastElementChild.textContent = stories.length;
  }

  function select(tab) {
    current = tab;
    stop();
    tabs.forEach((button, i) => {
      button.setAttribute('aria-selected', i === tab);
      button.tabIndex = i === tab ? 0 : -1;
    });
    decks.forEach(({ panel }, i) => {
      panel.toggleAttribute('data-active', i === tab);
      panel.inert = i !== tab && !phone.matches;
    });
    paint(decks[tab]);
  }

  function goTo(deck, index, interaction) {
    stop();
    deck.index = index;
    paint(deck);
    report(deck, interaction);
  }

  /** At the end of a tab, the arrows go on with the next one. */
  function step(by, interaction) {
    const deck = decks[current];
    const to = deck.index + by;
    if (to >= 0 && to < deck.stories.length) {
      goTo(deck, to, interaction);
    } else {
      const next = decks[(current + by + decks.length) % decks.length];
      next.index = by > 0 ? 0 : next.stories.length - 1;
      select(next.tab);
      next.reported = -1;
      report(next, interaction);
    }
    const { stories, index, tab } = decks[current];
    const group = tab === deck.tab ? '' : `${tabs[tab].textContent.trim()}: `;
    status.textContent = `${group}Story ${index + 1} of ${stories.length}`;
  }

  controls.firstElementChild.addEventListener('click', () => step(-1, 'arrow'));
  controls.lastElementChild.addEventListener('click', () => step(1, 'arrow'));

  function pick(tab) {
    if (tab === current) return;
    select(tab);
    decks[tab].reported = -1; // a tab counts, even if its story was the last one there
    report(decks[tab], 'tab');
  }

  tabs.forEach((button, i) => {
    button.addEventListener('click', () => pick(i));
    button.addEventListener('keydown', (event) => {
      const last = tabs.length - 1;
      const next = {
        ArrowDown: i === last ? 0 : i + 1,
        ArrowRight: i === last ? 0 : i + 1,
        ArrowUp: i === 0 ? last : i - 1,
        ArrowLeft: i === 0 ? last : i - 1,
        Home: 0,
        End: last,
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      pick(next);
      tabs[next].focus();
    });
  });

  // --- A swipe on tablets

  let swipe = null;
  let hasSwiped = false;
  stage.addEventListener('pointerdown', ({ pointerType, isPrimary, target, clientX: x, clientY: y }) => {
    const isOurs = !phone.matches && pointerType !== 'mouse' && isPrimary && !target.closest('.story-player');
    swipe = isOurs ? { x, y } : null;
  });
  stage.addEventListener('pointercancel', () => (swipe = null));
  stage.addEventListener('pointerup', ({ clientX, clientY }) => {
    if (!swipe) return;
    const dx = clientX - swipe.x;
    const dy = clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) < SWIPE || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
    hasSwiped = true;
    setTimeout(() => (hasSwiped = false));
    step(dx < 0 ? 1 : -1, 'swipe');
  });
  stage.addEventListener(
    'click',
    (event) => {
      if (!hasSwiped) return;
      event.preventDefault();
      event.stopPropagation();
    },
    true,
  );

  // --- Phones

  const stride = ({ stories }) => (stories.length > 1 ? stories[1].offsetLeft - stories[0].offsetLeft : 1);

  /** The place for the texts is as high as the one that shows. */
  function fit({ captions, texts, index }) {
    if (captions) captions.style.height = `${texts[index].offsetHeight}px`;
  }

  function setOpen(deck, isOpen) {
    deck.panel.toggleAttribute('data-open', isOpen);
    deck.toggle.setAttribute('aria-expanded', isOpen);
    if (!isOpen && playing && deck.panel.contains(playing.place)) stop();
  }

  /** The texts leave their stories, so that they hold still while the cards move. */
  function placeTexts(deck) {
    if (phone.matches && !deck.captions) {
      deck.captions = document.createElement('div');
      deck.captions.className = 'story-captions';
      deck.captions.append(...deck.texts);
      deck.dots[0].parentElement.after(deck.captions);
    } else if (!phone.matches && deck.captions) {
      deck.stories.forEach((story, i) => story.append(deck.texts[i]));
      deck.captions.remove();
      deck.captions = null;
    }
  }

  function layOut() {
    stop();
    for (const deck of decks) {
      const { panel, fold, toggle, reel, tab } = deck;
      const [region, id] = phone.matches ? [fold, toggle.id] : [panel, tabs[tab].id];
      for (const element of [panel, fold]) {
        element.removeAttribute('role');
        element.removeAttribute('aria-labelledby');
      }
      region.setAttribute('role', phone.matches ? 'region' : 'tabpanel');
      region.setAttribute('aria-labelledby', id);
      panel.inert = !phone.matches && tab !== current;
      placeTexts(deck);
      paint(deck);
      if (phone.matches) reel.scrollLeft = deck.index * stride(deck);
    }
  }

  for (const deck of decks) {
    const { reel, stories, toggle, texts } = deck;
    const takeScroll = watchScroll(reel);
    let pressed = null; // what began the scroll, if it wasn't a swipe
    let frame = 0;

    const scrollTo = (index, interaction) => {
      if (index !== deck.index) pressed = interaction;
      reel.scrollTo({ left: index * stride(deck), behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    };

    const dots = document.createElement('div');
    dots.className = 'dots';
    deck.dots = stories.map((_, i) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'dot';
      dot.setAttribute('aria-label', `Story ${i + 1} of ${stories.length}`);
      dot.addEventListener('click', () => (phone.matches ? scrollTo(i, 'dot') : goTo(deck, i, 'dot')));
      return dot;
    });
    dots.append(...deck.dots);
    dots.hidden = stories.length < 2;
    reel.after(dots);

    toggle.addEventListener('click', () => setOpen(deck, !deck.panel.hasAttribute('data-open')));

    // --near is 1 for a card in the middle and 0 for the ones beside it.
    reel.addEventListener(
      'scroll',
      () => {
        if (!phone.matches || frame) return;
        frame = requestAnimationFrame(() => {
          frame = 0;
          const at = reel.scrollLeft / stride(deck);
          stories.forEach((story, i) => story.style.setProperty('--near', Math.max(0, 1 - Math.abs(i - at)).toFixed(3)));
          const index = Math.max(0, Math.min(stories.length - 1, Math.round(at)));
          if (index === deck.index) return;
          if (playing && reel.contains(playing.place)) stop();
          deck.index = index;
          paint(deck);
        });
      },
      { passive: true },
    );
    onScrollEnd(reel, () => {
      const interaction = pressed || takeScroll();
      pressed = null;
      if (phone.matches && interaction) report(deck, interaction);
    });

    // A card at the side first comes to the middle.
    stories.forEach((story, i) =>
      story.querySelector('.story-card').addEventListener(
        'click',
        (event) => {
          if (!phone.matches || i === deck.index) return;
          event.preventDefault();
          event.stopPropagation();
          scrollTo(i, 'tap');
        },
        true,
      ),
    );

    // Fonts that arrive, or a turned phone, change the height of a text.
    const observer = new ResizeObserver(() => fit(deck));
    texts.forEach((text) => observer.observe(text));
  }

  count.hidden = controls.hidden = false;
  if (decks.length === 1 && decks[0].stories.length === 1) count.hidden = controls.hidden = true;
  select(0);
  layOut();
  phone.addEventListener('change', layOut);
}
