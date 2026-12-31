// Runs in the preview of a content type (pipeline/typePreview.js), never on the
// site. Each edit gives a new document; this makes it look like the one before went
// on: same scroll position, same items open. The other side is BlockFrame.jsx in
// the editor.

const LONGEST_WAIT = 1500; // ms; a font that hangs must not hold up the preview

const all = [...document.querySelectorAll('details')];
const byDefault = all.map(({ open }) => open); // before other scripts, as the template has it
const send = (type) =>
  parent.postMessage({ type, scroll: scrollY, items: all.map(({ open }, i) => [byDefault[i], open]) }, '*');

function restore({ scroll = 0, items = [] }) {
  // With other items, or another choice of which are open, the template decides.
  if (items.length === all.length && items.every(([open], i) => open === byDefault[i])) {
    all.forEach((details, i) => (details.open = items[i][1]));
  }
  scrollTo({ top: scroll, behavior: 'instant' });
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

addEventListener('message', async ({ source, data }) => {
  if (source !== parent || data?.type !== 'restore') return;
  if (data.last) {
    restore(data.last);
    // Entrances have played already.
    await wait(50);
    for (const animation of document.getAnimations()) {
      if (Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish();
    }
  }
  send('ready');
  addEventListener('scroll', () => send('state'), { passive: true });
  document.addEventListener('toggle', () => send('state'), true);
});

// A link would leave the preview. After the block's own scripts, which may use it.
addEventListener('click', (event) => {
  if (event.target.closest?.('a')) event.preventDefault();
});

if (document.readyState !== 'complete') {
  await new Promise((resolve) => addEventListener('load', resolve, { once: true }));
}
await Promise.race([document.fonts.ready, wait(LONGEST_WAIT)]);
send('loaded');
