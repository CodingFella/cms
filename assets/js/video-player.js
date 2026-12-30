// Plays a video where a block wants it. `videoPlayer` in site.config.json is the
// folder of a Video.js skin (scu-skin.js and scu-skin.css), which is about a
// megabyte, so it is fetched when someone is about to need it. Without one, or
// when it doesn't arrive, the browser's own player is used.

import { reportVideo } from './analytics.js';

const MEDIA_SLOT = 'Add a compatible media component here.'; // a comment in the skin's HTML
const HAS_CAPTIONS = /^(captions|subtitles)$/;

const skins = new Map(); // folder -> promise of its HTML, or of null
let count = 0;

/** @returns {Promise<string|null>} */
function loadSkin(folder) {
  if (!folder) return Promise.resolve(null);
  if (!skins.has(folder)) {
    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = `${folder}scu-skin.css`;
    const styled = new Promise((resolve) => (style.onload = style.onerror = resolve));
    document.head.append(style);
    skins.set(
      folder,
      Promise.all([import(`${folder}scu-skin.js`), styled]).then(
        () => window.SCUVideoSkin?.template ?? null,
        () => null,
      ),
    );
  }
  return skins.get(folder);
}

/** Fetches the player once someone points at a button that needs it, or reaches it. */
export function prepareOn(button, folder) {
  for (const type of ['pointerenter', 'focus']) {
    button.addEventListener(type, () => loadSkin(folder), { once: true });
  }
}

/**
 * Puts a player into `place` and starts it.
 * @param {HTMLElement} place
 * @param {{ url: string, title: string, name?: string, section: string, poster?: string,
 *   folder?: string, isWanted?: () => boolean }} options - `title`: names the player for
 *   screen readers; `name`: the title it shows; `isWanted`: whether to go on once it is loaded
 * @returns {Promise<HTMLElement|null>} The element that takes the focus
 */
export async function playVideo(place, { url, title, name = '', section, poster, folder, isWanted = () => true }) {
  const spinner = document.createElement('span');
  spinner.className = 'video-spinner';
  place.append(spinner);
  const skin = await loadSkin(folder);
  spinner.remove();
  if (!isWanted()) return null;

  const { player, media, focus } = skin ? buildSkinned(skin) : buildPlain();
  if (poster) player.setAttribute('poster', poster);
  if (skin) player.setAttribute('content-title', name);
  focus.setAttribute('aria-label', title);
  media.setAttribute('playsinline', '');
  media.setAttribute('crossorigin', 'anonymous'); // for the captions
  media.setAttribute('src', url);
  if (skin) {
    const data = document.createElement('mux-data');
    data.metadata = { video_title: title, player_name: document.location.hostname };
    player.append(data);
  }
  showCaptions(media);
  reportVideo(media, { title, section, url });
  place.append(player);
  // Phones only let a video start by itself without sound.
  if (matchMedia('(width < 48rem)').matches) media.muted = true;
  start(media);
  return focus;
}

function buildPlain() {
  const media = document.createElement('video');
  media.className = 'video-plain';
  media.controls = true;
  return { player: media, media, focus: media };
}

function buildSkinned(html) {
  const player = document.createElement('video-player');
  const media = document.createElement('mux-video');
  count++;
  player.innerHTML = html.replace(/\bvjs-[\w-]+/g, (id) => `${id}-${count}`); // ids, once per player
  const container = player.querySelector('media-container');
  const slot = [...container.childNodes].find(
    (node) => node.nodeType === Node.COMMENT_NODE && node.data.trim() === MEDIA_SLOT,
  );
  container.replaceChild(media, slot);
  return { player, media, focus: container };
}

/** Turns on the first captions, because a visitor may have the sound off. */
function showCaptions(media) {
  media.textTracks?.addEventListener('addtrack', ({ track }) => {
    if (!HAS_CAPTIONS.test(track.kind)) return;
    const others = [...media.textTracks].filter((other) => other !== track);
    if (!others.some(({ mode }) => mode === 'showing')) track.mode = 'showing';
  });
}

async function start(media, isRetry = false) {
  try {
    await media.play();
  } catch ({ name }) {
    if (!media.isConnected || isRetry) return;
    if (name === 'AbortError') {
      // The stream was attached after play() was called.
      media.addEventListener('canplay', () => media.isConnected && start(media, true), { once: true });
    } else if (name === 'NotAllowedError' && !media.muted) {
      media.muted = true;
      start(media, true);
    }
  }
}
