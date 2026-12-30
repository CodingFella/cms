// Closes the dropdowns of a department's menu. They open without this script:
// the arrows are <details>, and CSS does it for the mouse.

const GROUP = '.menu-group';

const openOnes = () => document.querySelectorAll('.department-header details[open]');
/** On phones the menu lies over the page, and what is open there stays open. */
const isRow = (element) => !element.closest('[popover]')?.matches(':popover-open');

/** Closes the open ones that `target` isn't in. */
function closeOthers(target) {
  for (const details of openOnes()) {
    if (isRow(details) && !details.parentElement.contains(target)) details.open = false;
  }
}

document.addEventListener('click', ({ target }) => closeOthers(target));
document.addEventListener('focusin', ({ target }) => closeOthers(target));

document.addEventListener('keydown', ({ key }) => {
  if (key !== 'Escape') return;
  for (const details of openOnes()) {
    if (!isRow(details)) continue;
    const hadFocus = details.contains(document.activeElement);
    details.open = false;
    if (hadFocus) details.querySelector('summary').focus();
  }
  // One that is open because the mouse is on it
  for (const group of document.querySelectorAll(`${GROUP}:hover`)) group.dataset.closed = '';
});

document.addEventListener('pointerout', ({ target, relatedTarget, pointerType }) => {
  const group = target.closest?.(GROUP);
  if (!group || pointerType !== 'mouse' || group.contains(relatedTarget)) return;
  delete group.dataset.closed;
  const details = group.querySelector('details');
  // After a click on the arrow. With the focus in it, someone may be using the keys.
  if (isRow(details) && !details.matches(':focus-within:has(:focus-visible)')) details.open = false;
});
