// Tells Google Tag Manager what visitors do with videos and carousels, with the
// names of events and keys that scu.edu already reports.

const push = (event) => (window.dataLayer ??= []).push(event);

/**
 * A visitor's own move in a carousel, never one that the page makes by itself.
 * Every key is always there, because Tag Manager keeps one from push to push.
 * @param {{ name: string, group?: string, index?: number, total?: number, title?: string,
 *   percent?: number, interaction: string, layout?: string }} move - `index` from 0
 */
export function reportMove({ name, group, index, total, title, percent, interaction, layout = layoutName() }) {
  push({
    event: 'carousel_slide',
    carousel_name: name,
    slide_group: group,
    slide_index: index === undefined ? undefined : index + 1,
    slide_total: total,
    slide_title: title,
    scroll_percent: percent,
    interaction,
    layout,
  });
}

function layoutName() {
  if (matchMedia('(width < 48rem)').matches) return 'mobile';
  return matchMedia('(width < 62rem)').matches ? 'tablet' : 'desktop';
}

const MILESTONES = [25, 50, 75];

/** Reports the start, the milestones and the end of a video. */
export function reportVideo(media, { title, section, url }) {
  let isStarted = false;
  let reached = 0; // how many milestones

  const report = (event, percent) =>
    push({
      event,
      video_title: title,
      video_section: section,
      video_percent: percent,
      video_current_time: Math.round(media.currentTime),
      video_duration: Number.isFinite(media.duration) ? Math.round(media.duration) : 0,
      video_url: url,
      video_provider: new URL(url).hostname.endsWith('mux.com') ? 'mux' : 'file',
    });
  const reportUpTo = (percent) => {
    while (percent >= MILESTONES[reached]) report('video_progress', MILESTONES[reached++]);
  };

  media.addEventListener('play', () => {
    if (isStarted) return;
    isStarted = true;
    reached = 0;
    report('video_start', 0);
  });
  media.addEventListener('timeupdate', () => {
    if (isStarted && media.duration > 0) reportUpTo((media.currentTime / media.duration) * 100);
  });
  media.addEventListener('ended', () => {
    if (!isStarted) return;
    reportUpTo(100);
    report('video_complete', 100);
    isStarted = false; // playing it again counts as another time
  });
}

const SCROLL_KEYS = /^(Arrow(Left|Right)|Page(Up|Down)|Home|End|Tab)$/;
const INPUT_TIME = 1000; // how soon after an input a scroll has to start

/**
 * Tells a visitor's scroll of a strip from one that the page makes.
 * @returns {() => string|null} 'swipe' or 'scroll' if a visitor began the last one; only once
 */
export function watchScroll(strip) {
  let input = null;
  let active = null;
  const note = (how) => (input = { how, at: performance.now() });

  // A touch is cancelled once the browser takes it for a scroll, which a tap never is.
  strip.addEventListener('pointercancel', ({ pointerType }) => pointerType !== 'mouse' && note('swipe'));
  strip.addEventListener('wheel', () => note('scroll'), { passive: true });
  strip.addEventListener('keydown', ({ key }) => SCROLL_KEYS.test(key) && note('scroll'));
  strip.addEventListener(
    'scroll',
    () => {
      if (input && performance.now() - input.at < INPUT_TIME) active = input.how;
    },
    { passive: true },
  );
  return () => {
    const how = active;
    input = active = null;
    return how;
  };
}

/** Calls back when a strip comes to rest. */
export function onScrollEnd(strip, callback) {
  if ('onscrollend' in window) {
    strip.addEventListener('scrollend', callback);
    return;
  }
  let timer;
  strip.addEventListener(
    'scroll',
    () => {
      clearTimeout(timer);
      timer = setTimeout(callback, 150);
    },
    { passive: true },
  );
}
