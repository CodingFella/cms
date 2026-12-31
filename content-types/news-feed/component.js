// Rolls through the words of the heading, and gets three stories from the news
// site through WordPress's own API.

import '/assets/js/cursor-badge.js';
import { whenVisible } from '/assets/js/reveal.js';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// --- The heading -----------------------------------------------------------

const ROLL = 1200; // ms, as in the CSS
const HOVER_ROLL = 1000;
const DRAW = 620; // the line below the last word
// All of it together. What moves by itself for longer needs a button to pause it (WCAG 2.2.2).
const TOTAL = 4900;

function setUpWords(heading) {
  const list = heading.querySelector('.news-words');
  const last = list.children.length - 1;
  const line = heading.querySelector('filter');
  heading.style.setProperty('--rough', `url(#${line.id})`);
  const move = (index) => list.style.setProperty('--index', index);
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function roll() {
    await document.fonts.ready; // the line is as wide as the word
    const pace = last > 1 ? Math.min(1900, (TOTAL - DRAW - ROLL) / (last - 1)) : 0;
    for (let index = 1; index <= last; index++) {
      move(index);
      await wait(index < last ? pace : ROLL);
    }
    finish();
  }

  function finish() {
    list.children[last].toggleAttribute('data-drawn', true);
    playWithWords();
  }

  /** Pointing at the last word rolls on to another one, and back. */
  function playWithWords() {
    const resting = list.children[last].textContent;
    const words = heading.dataset.hoverWords.split(',').filter((word) => word && word !== resting);
    if (!words.length || reducedMotion.matches || !matchMedia('(hover: hover)').matches) return;

    const row = document.createElement('li');
    const word = document.createElement('span');
    row.append(word);
    list.append(row);
    list.style.transitionDuration = `${HOVER_ROLL}ms`;
    const area = heading.querySelector('.news-window'); // it stays, while the words move under the pointer
    area.dataset.cursor = 'shuffle';

    let at = last;
    let wanted = last;
    let isRolling = false;
    // Each roll plays to its end, and only then looks at where the pointer is now.
    async function step() {
      if (isRolling || wanted === at) return;
      isRolling = true;
      if (wanted > last) {
        const others = words.length > 1 ? words.filter((other) => other !== word.textContent) : words;
        word.textContent = others[Math.floor(Math.random() * others.length)];
        list.children[last].removeAttribute('data-drawn');
      }
      move((at = wanted));
      await wait(HOVER_ROLL + 100);
      isRolling = false;
      if (at === last && wanted === last) list.children[last].toggleAttribute('data-drawn', true);
      step();
    }
    area.addEventListener('mouseenter', () => step((wanted = last + 1)));
    area.addEventListener('mouseleave', () => step((wanted = last)));
  }

  if (last < 1 || reducedMotion.matches) {
    move(last);
    finish();
  } else {
    whenVisible(heading, '0px 0px -20% 0px', () => setTimeout(roll, 1000));
  }
}

// --- The stories -----------------------------------------------------------

const SLOTS = ['center', 'left', 'right']; // the large one gets the newest story
const FIELDS = '_embed=wp:featuredmedia,wp:term&_fields=id,link,title,_links,_embedded';
const TIMEOUT = 10_000;

async function showStories(list) {
  const { site, tag, level } = list.dataset;
  list.setAttribute('aria-busy', 'true');
  try {
    const stories = tag ? await storiesWithTag(site, tag) : await pickedStories(site);
    if (!stories.length) throw new Error('there are no stories');
    const items = new Map([...list.children].map((item) => [item.dataset.slot, item]));
    SLOTS.forEach((slot, index) => {
      const item = items.get(slot);
      if (stories[index]) item.replaceChildren(...storyCard(stories[index], slot, level));
      else item.remove();
    });
    // On narrow screens the large story comes first and the button last, also for the keyboard.
    const narrow = matchMedia('(width < 62rem)');
    const head = list.previousElementSibling;
    const button = head.querySelector('.btn');
    const order = () => {
      if (button) narrow.matches ? list.after(button) : head.append(button);
      const [center, left] = [items.get('center'), items.get('left')];
      if (narrow.matches) list.prepend(center);
      else if (left.isConnected) left.after(center);
    };
    order();
    narrow.addEventListener('change', order);
  } catch (err) {
    console.warn(`No stories from ${site}: ${err.message}`);
    list.remove(); // the button still leads to them
  }
  list.removeAttribute('aria-busy');
}

async function load(site, path) {
  const res = await fetch(`${site}/wp-json/wp/v2/${path}`, { signal: AbortSignal.timeout(TIMEOUT) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** The part of a query that leaves out what the site keeps off its own lists. */
async function withoutHidden(site) {
  const [category] = await load(site, 'categories?slug=hidden-on-site&_fields=id').catch(() => []);
  return category ? `&categories_exclude=${category.id}` : '';
}

/** What editors picked there for the home page, filled up with the latest. */
async function pickedStories(site) {
  const [places, hidden] = await Promise.all([
    load(site, `homepage_placement?slug=${SLOTS.map((slot) => `homepage-${slot}`)}&_fields=id,slug`).catch(() => []),
    withoutHidden(site),
  ]);
  const [latest, ...picked] = await Promise.all([
    load(site, `posts?per_page=6${hidden}&${FIELDS}`),
    ...SLOTS.map((slot) => {
      const place = places.find(({ slug }) => slug === `homepage-${slot}`);
      return place ? load(site, `posts?per_page=1&homepage_placement=${place.id}${hidden}&${FIELDS}`).catch(() => []) : [];
    }),
  ]);
  const used = new Set();
  const take = (story) => story && !used.has(story.id) && used.add(story.id) && story;
  const chosen = picked.map(([story]) => take(story));
  return chosen.map((story) => story || latest.find(take)).filter(Boolean);
}

/** The latest stories with a tag, or else just the latest. */
async function storiesWithTag(site, tag) {
  const slug = tag.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const [[term], hidden] = await Promise.all([load(site, `tags?slug=${slug}&_fields=id`), withoutHidden(site)]);
  const tagged = term ? await load(site, `posts?per_page=3&tags=${term.id}${hidden}&${FIELDS}`) : [];
  return tagged.length ? tagged : load(site, `posts?per_page=3${hidden}&${FIELDS}`);
}

/** WordPress sends names and titles as HTML. */
const plainText = (html) => new DOMParser().parseFromString(html, 'text/html').body.textContent;

function storyCard({ link, title, _embedded: embedded = {} }, slot, level) {
  const photo = document.createElement('div');
  photo.className = 'news-photo';
  const image = storyImage(embedded['wp:featuredmedia']?.[0], slot);
  if (image) photo.append(image);

  const terms = (embedded['wp:term'] || []).flat();
  const topic =
    terms.find(({ taxonomy }) => taxonomy === 'post_tag') ||
    terms.find(({ taxonomy, slug }) => taxonomy === 'category' && slug !== 'hidden-on-site');
  const kicker = document.createElement('p');
  kicker.textContent = topic ? plainText(topic.name) : '';

  const heading = document.createElement(level);
  const anchor = document.createElement('a');
  if (/^https?:/.test(link)) anchor.href = link;
  anchor.textContent = plainText(title.rendered);
  heading.append(anchor);
  return [photo, kicker, heading].filter((part) => part !== kicker || topic);
}

/** The photo in all sizes that have its own shape: the square one is a cut-out. */
function storyImage(media, slot) {
  const { width, height, sizes = {} } = media?.media_details || {};
  if (!media?.source_url || !width) return null;
  const ratio = width / height;
  const files = [{ source_url: media.source_url, width, height }, ...Object.values(sizes)]
    .filter((file) => file.source_url && Math.abs(file.width / file.height - ratio) < ratio * 0.02)
    .sort((a, b) => a.width - b.width);
  const image = document.createElement('img');
  image.alt = ''; // the title right below is the link
  image.loading = 'lazy';
  // Without this, the news site could set cookies here. It needs a header from there, so
  // if a photo fails, it is loaded again as an ordinary image.
  image.crossOrigin = 'anonymous';
  image.addEventListener('error', () => image.removeAttribute('crossorigin'), { once: true });
  image.sizes = slot === 'center' ? '(min-width: 62rem) 445px, 100vw' : '(min-width: 62rem) 303px, (min-width: 48rem) 50vw, 100vw';
  image.srcset = files.map((file) => `${file.source_url} ${file.width}w`).join(', ');
  image.src = (files.find((file) => file.width >= 768) || files.at(-1)).source_url;
  return image;
}

// Last, because they use the constants above.
for (const heading of document.querySelectorAll('.news-heading')) setUpWords(heading);
for (const list of document.querySelectorAll('.news-stories')) showStories(list);
