// Gets the events of a LiveWhale widget and shows them as cards. LiveWhale has
// several looks for its widgets, so this goes by what they share. Only text and
// links are used, never its HTML.

const TIMEOUT = 10_000;

const clean = (element) => element?.textContent.trim().replace(/\s+/g, ' ') ?? '';

/** What a widget says about each event, without those that have no name. */
function readEvents(page) {
  const boxes = [...page.querySelectorAll('.media, .row > [class*="col-md-4"]')];
  return boxes
    .map((box) => {
      const link = box.querySelector(':is(h2, h3, h4, h5, h6) a');
      const when = box.querySelector('.events-time-and-location, .events-date-time-and-location, strong');
      const month = box.querySelector('.events-month');
      const day = box.querySelector('.events-day');
      const taken = [link, when, month, day].filter(Boolean);
      // The first paragraph that is none of the above
      const text = [...box.querySelectorAll('p, .intro')].find(
        (part) => clean(part) && !taken.some((other) => part.contains(other) || other.contains(part)),
      );
      return {
        name: clean(link),
        url: /^https?:/.test(link?.href) ? link.href : '',
        when: clean(when),
        month: clean(month),
        day: clean(day),
        text: clean(text),
      };
    })
    .filter(({ name, url }) => name && url);
}

function eventItem(event, template) {
  const item = template.content.querySelector('li').cloneNode(true);
  const part = (name) => item.querySelector(`[data-part="${name}"]`);
  for (const name of ['month', 'day', 'name', 'when', 'text']) {
    part(name).textContent = event[name];
    if (!event[name]) part(name).remove();
  }
  part('name').href = event.url;
  if (!event.day) part('date').remove();
  return item;
}

async function showEvents(place) {
  const template = place.parentElement.querySelector('template');
  place.setAttribute('aria-busy', 'true');
  try {
    const res = await fetch(place.dataset.events, { signal: AbortSignal.timeout(TIMEOUT) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const page = new DOMParser().parseFromString(await res.text(), 'text/html');
    const events = readEvents(page).slice(0, Number(place.dataset.count));
    if (!events.length) throw new Error('there are none');
    const list = template.content.querySelector('ul').cloneNode();
    list.append(...events.map((event) => eventItem(event, template)));
    place.replaceChildren(list);
  } catch (err) {
    console.warn(`No events from ${place.dataset.events}: ${err.message}`);
    const note = document.createElement('p');
    note.textContent = 'No events to show right now.';
    place.replaceChildren(note);
  }
  place.removeAttribute('aria-busy');
}

document.querySelectorAll('[data-events]').forEach(showEvents);
