// server/src/import/__tests__/t4Client.test.js

import { describe, expect, it, vi } from 'vitest';
import { choices, createT4Client, elementsOf, plainText, sectionSlug } from '../t4Client.js';

const answer = (body, status = 200, headers = {}) =>
  new Response(body === null ? null : JSON.stringify(body), { status, headers });

function client(...answers) {
  const send = vi.fn(async () => answers.shift());
  const wait = vi.fn(async () => {});
  const t4 = createT4Client({ baseUrl: 'https://t4.test/rs/', token: 'secret', fetch: send, wait });
  return { t4, send, wait };
}

describe('the T4 client', () => {
  it('only sends GET, with the bare token, and follows no redirect', async () => {
    const { t4, send } = client(answer({ id: 5 }));
    expect(await t4.content(1, 5)).toEqual({ id: 5 });
    const [url, options] = send.mock.calls[0];
    expect(url.href).toBe('https://t4.test/rs/content/1/5/en');
    expect(options).toMatchObject({
      method: 'GET',
      redirect: 'error',
      headers: { Authorization: 'secret' },
    });
  });

  it('waits and tries again when T4 is busy, but not when it refuses', async () => {
    const busy = client(answer({}, 429, { 'Retry-After': '7' }), answer({}, 503), answer({ id: 1 }));
    expect(await busy.t4.content(1, 1)).toEqual({ id: 1 });
    expect(busy.wait.mock.calls).toEqual([[7000], [4000]]);
    const refused = client(answer({}, 401));
    await expect(refused.t4.content(1, 1)).rejects.toThrow('Is the token still valid?');
    expect(refused.send).toHaveBeenCalledTimes(1);
    expect(await client(answer(null, 404)).t4.content(1, 1)).toBeNull();
  });

  it('walks a section with the addresses of those below it', async () => {
    const routes = {
      'hierarchy/1/en': { name: 'News' },
      'hierarchy/1/en/contents': { children: [{ id: 10, content: { contentTypeID: 216 } }] },
      'hierarchy/1/en/subsections': { children: [{ id: 2, name: 'Arts &amp; Events' }] },
    };
    const send = async (url) => {
      const found = routes[url.pathname.slice(4)];
      return found ? answer(found) : answer(null, 204);
    };
    const t4 = createT4Client({ baseUrl: 'https://t4.test/rs/', token: 'x', fetch: send });
    const sections = await t4.walk(1, '/news/');
    expect(sections.map(({ name, url, items }) => [name, url, items])).toEqual([
      ['News', '/news/', [{ id: 10, typeId: 216 }]],
      ['Arts & Events', '/news/arts--events/', []],
    ]);
  });
});

it('reads the ways T4 stores values', () => {
  expect(elementsOf({ elements: { 'SCU Tags#12:6': '68:1, 2', 'A#b#3:1': null } })).toEqual({
    'SCU Tags': '68:1, 2',
    'A#b': '',
  });
  expect(choices('68:1, 2')).toEqual({ listId: '68', ids: ['1', '2'] });
  expect(choices('68:')).toEqual({ listId: '68', ids: [] });
  expect(choices('Law: a history')).toEqual({ listId: null, ids: [] });
  expect(plainText(' Ann&#39;s &amp; Bob&#x2F;Cy ')).toBe("Ann's & Bob/Cy");
  expect(plainText('Ann &rsquo;15 a < b')).toBe('Ann ’15 a < b');
  expect(sectionSlug('Abbott, Michael')).toBe('abbott-michael');
});
