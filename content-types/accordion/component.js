// "Expand all" / "Collapse all". One listener serves every accordion on the page.
// The button's label isn't set here: the CSS picks it from which items are open.

document.addEventListener('click', (event) => {
  const button = event.target.closest('.accordion-toggle');
  if (!button) return;

  const items = [...button.parentElement.querySelectorAll(':scope > .accordion-item')];
  const open = items.some((item) => !item.open);
  for (const item of items) item.open = open;
});
