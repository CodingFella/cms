// The filters beside a list of policies. All of them are on the page already, so
// this only hides those that don't fit. What was picked is kept in the address
// (?category=ethics), which the categories on policies link to.

const NOTHING = 'No results found. Try adjusting your filters.';

function start(list) {
  const { param } = list.dataset;
  const keywords = list.querySelector('.policy-keywords');
  const select = list.querySelector('.policy-select');
  const buttons = [...list.querySelectorAll('.filter-button')];
  const status = list.querySelector('.policy-status');
  let picked = '';

  function update() {
    const words = keywords.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const item of list.querySelectorAll('[data-policy]')) {
      const { options, words: text } = item.dataset;
      const fits =
        (!picked || options.toLowerCase().split(' ').includes(picked)) &&
        words.every((word) => text.includes(word));
      item.hidden = !fits;
      if (fits) shown++;
    }
    for (const group of list.querySelectorAll('.policy-group')) {
      group.hidden = !group.querySelector('[data-policy]:not([hidden])');
    }
    // Read aloud; only seen when nothing is left.
    status.textContent = shown ? `${shown} ${shown === 1 ? 'policy' : 'policies'}` : NOTHING;
    status.classList.toggle('sr-only', shown > 0);
  }

  function pick(value) {
    picked = value;
    select.value = value;
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.value === value));
    }
    const url = new URL(location.href);
    if (value) url.searchParams.set(param, value);
    else url.searchParams.delete(param);
    if (url.href !== location.href) history.replaceState(history.state, '', url);
    update();
  }

  keywords.addEventListener('input', update);
  select.addEventListener('change', () => pick(select.value));
  for (const button of buttons) {
    // Picking the same one again shows all.
    button.addEventListener('click', () => pick(button.dataset.value === picked ? '' : button.dataset.value));
  }
  list.querySelector('.policy-clear').addEventListener('click', () => {
    keywords.value = '';
    pick('');
  });

  // Links from before this site have "_" between the words.
  const asked = new URLSearchParams(location.search).get(param)?.toLowerCase().replaceAll('_', '-');
  if (asked && buttons.some(({ dataset, disabled }) => dataset.value === asked && !disabled)) {
    pick(asked);
    list.scrollIntoView();
  } else if (keywords.value) update(); // the browser fills it in again after going back
}

document.querySelectorAll('.policy-index:has(.policy-filters)').forEach(start);
