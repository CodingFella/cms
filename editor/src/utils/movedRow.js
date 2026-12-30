// editor/src/utils/movedRow.js

/** Bring a row into view. One taller than the screen shows its header, not its end. */
function scrollToRow(element) {
  const { top, height } = element.getBoundingClientRect();
  const fits = height < window.innerHeight / 2;
  const headerShows = top > 120 && top < window.innerHeight - 80;
  if (!fits && headerShows) return;
  element.scrollIntoView?.({ behavior: 'smooth', block: fits ? 'nearest' : 'start' });
}

/** Show where a row that was just moved went. */
export function showMovedRow(element) {
  if (!element?.isConnected) return;
  scrollToRow(element);
  element.classList.remove('drop-flash');
  void element.offsetWidth; // so a second move flashes again
  element.classList.add('drop-flash');
  element.addEventListener('animationend', () => element.classList.remove('drop-flash'), {
    once: true,
  });
}
