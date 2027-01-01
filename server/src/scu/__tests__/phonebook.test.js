// server/src/scu/__tests__/phonebook.test.js
import { describe, expect, it } from 'vitest';
import { contactOf, withPhonebookLinks } from '../phonebook.js';

const place = (id) => `<div class="pb_display${id}" data-id="${id}"></div>`;
const script = (id, org) =>
  `<script>loadWS({endpoint:"org", args: ["${org}",""], donefunc: function(results) { buildPB(results,"pb_display${id}"); }});</script>`;

describe('withPhonebookLinks', () => {
  it('makes one list of all directories on a page', async () => {
    const html = `<h1>A</h1>${place(1)}${script(1, 58)}${place(2)}${script(2, 4)}<p>End</p>`;
    const result = await withPhonebookLinks(html, async (org) => `R&D ${org}`);
    expect(result.match(/<ul>/g)).toHaveLength(1);
    expect(result).toContain(
      '<li><a href="https://www.scu.edu/apps/phonebook/org/58">R&amp;D 58</a></li><li><a href="https://www.scu.edu/apps/phonebook/org/4">R&amp;D 4</a></li>',
    );
    expect(result).not.toContain('class="pb_display');
  });

  it('leaves other pages alone', async () => {
    expect(await withPhonebookLinks('<p>Text</p>')).toBe('<p>Text</p>');
    expect(await withPhonebookLinks(null)).toBeNull();
  });
});

describe('contactOf', () => {
  const answer = (results) => async () => new Response(JSON.stringify({ results }));

  it('reads the phone and office that everyone can see', async () => {
    const positions = [{ posphone: '555-0100', locstring: "St. Joseph's Hall,  202" }, { posphone: '555-0101' }];
    const person = { email: 'login_required', positions };
    expect(await contactOf('AExample', answer({ person }))).toEqual({ phone: '555-0100', office: "St. Joseph's Hall, 202" });
  });

  it('has nothing for someone who is not in it', async () => {
    expect(await contactOf('nobody', answer({ people: [] }))).toEqual({});
  });
});
