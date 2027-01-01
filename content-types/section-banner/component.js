// Closes the menu of departments, which lies over the page. It opens without this script,
// because it is a <details>.

const MENU = '.section-banner [data-menu]';

const closeOutside = ({ target }) => {
  const menu = document.querySelector(`${MENU}[open]`);
  if (menu && !menu.contains(target)) menu.open = false;
};

document.addEventListener('click', closeOutside);
document.addEventListener('focusin', closeOutside);

document.addEventListener('keydown', ({ key }) => {
  const menu = key === 'Escape' && document.querySelector(`${MENU}[open]`);
  if (!menu) return;
  const hadFocus = menu.contains(document.activeElement);
  menu.open = false;
  if (hadFocus) menu.querySelector('summary').focus();
});
