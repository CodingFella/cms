// server/src/import/t4Client.js
// Reads content from TerminalFour's REST API. It can only send GET requests, so
// that an import can't change anything there.

const AT_ONCE = 4;
const TRIES = 5;
const TIMEOUT = 60_000;

/** Runs a function for each item, a few at a time. Results keep the order. */
export async function mapSome(items, fn, atOnce = AT_ONCE) {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(atOnce, items.length) }, worker));
  return results;
}

/**
 * @param {Object} options
 * @param {string} options.baseUrl  - e.g. "https://t4.example.edu/terminalfour/rs/"
 * @param {string} options.token
 * @param {string} [options.language]
 * @param {typeof fetch} [options.fetch]
 * @param {(ms: number) => Promise<void>} [options.wait]
 */
export function createT4Client({
  baseUrl,
  token,
  language = 'en',
  fetch: send = fetch,
  wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}) {
  /** @returns {Promise<any>} null if there is nothing there */
  async function get(route) {
    for (let attempt = 1; ; attempt++) {
      let res;
      try {
        res = await send(new URL(route, baseUrl), {
          method: 'GET',
          headers: { Authorization: token, Accept: 'application/json' },
          redirect: 'error', // never take the token to another address
          signal: AbortSignal.timeout(TIMEOUT),
        });
      } catch (err) {
        if (attempt === TRIES) throw new Error(`T4 didn't answer for ${route}: ${err.message}`);
      }
      if (res?.status === 204 || res?.status === 404) return null;
      if (res?.ok) return res.json();
      if (res && res.status !== 429 && res.status < 500) {
        const hint = [401, 403].includes(res.status) ? '. Is the token still valid?' : '';
        throw new Error(`T4 answered ${res.status} for ${route}${hint}`);
      }
      if (attempt === TRIES) throw new Error(`T4 answered ${res.status} for ${route}`);
      const seconds = Number(res?.headers.get('retry-after')) || 2 ** attempt;
      await wait(Math.min(seconds, 60) * 1000);
    }
  }

  const lists = new Map();
  /** The items of a predefined list: Map of id -> name. */
  function list(id) {
    if (!lists.has(id)) {
      lists.set(
        id,
        get(`list/${id}/${language}`).then(
          (data) => new Map((data?.items || []).map((item) => [String(item.id), item.name])),
        ),
      );
    }
    return lists.get(id);
  }

  /**
   * A section with all that is below it.
   * @returns {Promise<{ id, name, url, parent, items: { id, typeId }[] }[]>} url:
   *   made from the names, as T4 does
   */
  async function walk(sectionId, url) {
    const root = await get(`hierarchy/${sectionId}/${language}`);
    if (!root) throw new Error(`T4 has no section ${sectionId}`);
    const sections = [];
    let level = [{ id: sectionId, name: root.name, url, parent: null }];
    while (level.length) {
      const below = await mapSome(level, async (section) => {
        const [contents, subsections] = await Promise.all([
          get(`hierarchy/${section.id}/${language}/contents`),
          get(`hierarchy/${section.id}/${language}/subsections`),
        ]);
        section.items = (contents?.children || []).map(({ id, content }) => ({
          id,
          typeId: Number(content?.contentTypeID),
        }));
        return (subsections?.children || []).map(({ id, name }) => ({
          id,
          name: plainText(name),
          url: `${section.url}${sectionSlug(name)}/`,
          parent: section,
        }));
      });
      sections.push(...level);
      level = below.flat();
    }
    return sections;
  }

  return {
    list,
    walk,
    content: (sectionId, id) => get(`content/${sectionId}/${id}/${language}`),
  };
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** T4 escapes signs like ' and / in plain text. */
export const plainText = (value) =>
  String(value ?? '')
    .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (whole, dec, hex, name) => {
      if (name) return ENTITIES[name.toLowerCase()] ?? whole;
      return String.fromCodePoint(dec ? Number(dec) : parseInt(hex, 16));
    })
    .replace(/\s+/g, ' ')
    .trim();

/** "News & Events" -> "news--events", as in T4's addresses. */
export const sectionSlug = (name) =>
  plainText(name)
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s/g, '-');

/** The elements of an item by name; T4's keys are "name#elementId:typeId". */
export const elementsOf = (item) =>
  Object.fromEntries(
    Object.entries(item.elements || {}).map(([key, value]) => [
      key.replace(/#\d+:\d+$/, ''),
      typeof value === 'string' ? value : value == null ? '' : JSON.stringify(value),
    ]),
  );

/** What was chosen from a list: "68:12, 15" -> { listId: '68', ids: ['12', '15'] } */
export function choices(value) {
  const match = /^\s*(\d+):\s*((?:\d+\s*,?\s*)*)$/.exec(value || '');
  return { listId: match?.[1] ?? null, ids: match?.[2].match(/\d+/g) ?? [] };
}
