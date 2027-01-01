// Gets the events of a LiveWhale widget and shows them as cards or as a list.
// LiveWhale has several looks for its widgets, so this goes by what they share.
// Only text, links and the addresses of photos are used, never its HTML.

const TIMEOUT = 10_000;

const clean = (element) => element?.textContent.trim().replace(/\s+/g, ' ') ?? '';

/** The text of an element, with its line breaks but at most one blank line. */
function textWithBreaks(element) {
  if (!element) return '';
  const copy = element.cloneNode(true);
  const marker = '\u0000';
  copy.querySelectorAll('br').forEach((br) => br.replaceWith(marker));
  const lines = copy.textContent.split(marker).map((line) => line.trim().replace(/\s+/g, ' '));
  return lines.join('\n').trim().replace(/\n{3,}/g, '\n\n');
}

/** Its photo, which has no description of its own: the name is right beside it. */
function readPhoto(box) {
  const image = (box.closest('li') ?? box).querySelector('img');
  return /^https:/.test(image?.src) ? { src: image.src, srcset: image.srcset } : null;
}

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
        text: textWithBreaks(text),
        photo: readPhoto(box),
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
  // Cards have no place for one.
  if (event.photo && part('photo')) Object.assign(part('photo'), event.photo);
  else part('photo')?.remove();
  return item;
}

/**
 * The block of events that this one goes on from: the one in the row above, if
 * this has no heading of its own. Together they look like one list.
 */
function blockBefore(block) {
  if (block.querySelector(':scope > :is(h2, h3)')) return null;
  const row = block.closest('.row');
  return row?.previousElementSibling?.querySelector(':scope > * > .events') ?? null;
}

/** Says that there are no events, once for all blocks that look like one list. */
function showNone(place) {
  const block = place.closest('.events');
  const next = block.closest('.row')?.nextElementSibling?.querySelector(':scope > * > .events');
  const goesOn = next && blockBefore(next) === block;
  let hasEvents = false;
  for (let before = blockBefore(block); before; before = blockBefore(before)) {
    hasEvents ||= !!before.querySelector('[data-events] li');
  }
  if (!goesOn && !hasEvents) {
    const note = document.createElement('p');
    note.textContent = 'No events to show right now.';
    place.replaceChildren(note);
  } else if (block.querySelectorAll(':scope > :not(template, [data-events])').length === 0) {
    block.hidden = true;
  }
}

/** Shows the events of a block, and says whether there are any. */
async function showEvents(place) {
  const template = place.parentElement.querySelector('template');
  place.setAttribute('aria-busy', 'true');
  try {
    const res = await fetch(place.dataset.events, { signal: AbortSignal.timeout(TIMEOUT) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const page = new DOMParser().parseFromString(await res.text(), 'text/html');
    const events = readEvents(page).slice(0, Number(place.dataset.count) || undefined);
    if (!events.length) throw new Error('there are none');
    const list = template.content.querySelector('ul').cloneNode();
    list.append(...events.map((event) => eventItem(event, template)));
    place.replaceChildren(list);
  } catch (err) {
    console.warn(`No events from ${place.dataset.events}: ${err.message}`);
    return false;
  } finally {
    place.removeAttribute('aria-busy');
  }
  return true;
}

const places = [...document.querySelectorAll('[data-events]')];
// Which note to show depends on the blocks around it, so this waits for all.
Promise.all(places.map(showEvents)).then((shown) => places.filter((_, i) => !shown[i]).forEach(showNone));
