// The filters above a list of programs. All of them are on the page already, so this
// only hides those that don't fit. What was picked is kept in the address, such as
// ?show=minor&department=music, so that it is still there after going back.

const NOTHING = 'No programs found. Try adjusting your filters.';

function start(filters) {
  const list = filters.closest('.program-list');
  const search = filters.querySelector('.program-search');
  const department = filters.querySelector('.program-department'); // not in every list
  const buttons = [...filters.querySelectorAll('.filter-button')];
  const status = list.querySelector('.program-status');
  const items = [...list.querySelectorAll('[data-options]')];
  let kind = '';

  function update() {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    const picked = [kind, department?.value && `in:${department.value}`].filter(Boolean);
    let shown = 0;
    for (const item of items) {
      const options = item.dataset.options.split(' ');
      const fits =
        picked.every((option) => options.includes(option)) &&
        words.every((word) => item.dataset.words.includes(word));
      item.hidden = !fits;
      if (fits) shown++;
    }
    const all = `${items.length} program${items.length === 1 ? '' : 's'}`;
    status.textContent = !shown ? NOTHING : shown === items.length ? all : `${shown} of ${all}`;
  }

  function pick(value) {
    kind = value;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.value === value));
  }

  function remember() {
    const url = new URL(location.href);
    for (const [name, value] of [['show', kind], ['department', department?.value]]) {
      if (value) url.searchParams.set(name, value);
      else url.searchParams.delete(name);
    }
    if (url.href !== location.href) history.replaceState(history.state, '', url);
    update();
  }

  search.addEventListener('input', update);
  department?.addEventListener('change', remember);
  for (const button of buttons) {
    button.addEventListener('click', () => {
      pick(button.dataset.value);
      remember();
    });
  }

  const asked = new URLSearchParams(location.search);
  if (buttons.some(({ dataset }) => dataset.value === asked.get('show'))) pick(asked.get('show'));
  const slug = asked.get('department');
  if (department && [...department.options].some(({ value }) => value === slug)) department.value = slug;
  // The browser may also have filled in the search again.
  if (kind || department?.value || search.value) update();
}

document.querySelectorAll('.program-filters').forEach(start);
