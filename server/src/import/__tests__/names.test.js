// All names are made up.

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { readYear, splitName } from '../names.js';

beforeEach(() => vi.useFakeTimers({ now: new Date('2027-01-15') }));
afterEach(() => vi.useRealTimers());

it.each([
  ['Ann Lee ’28', { title: 'Ann Lee', classYear: 2028 }],
  ["Ann Lee '86", { title: 'Ann Lee', classYear: 1986 }],
  ['Ann B. Lee, Class of 1999', { title: 'Ann B. Lee', classYear: 1999 }],
  ["Bo B. Ray MBA'76", { title: 'Bo B. Ray', suffix: 'MBA', classYear: 1976 }],
  ['Bo Ray Jr. ’26', { title: 'Bo Ray Jr.', classYear: 2026 }],
  ['Fr. Bo Ray, S. J.', { title: 'Bo Ray', prefix: 'Fr.', suffix: 'S.J.' }],
  ['Ann Lee, M.D., Ph.D.', { title: 'Ann Lee', suffix: 'M.D., Ph.D.' }],
  ['Ann Lee, MA', { title: 'Ann Lee', suffix: 'MA' }],
])('takes %s apart', (name, parts) => expect(splitName(name)).toEqual(parts));

it.each(['Ann Lee', 'Bo MA', "Ann '60 and Bo Lee", 'Ann & Bo Lee ’80', "Ann Lee '84, '90", 'Ann (Annie) Lee', 'Ann Lee, Bo Ray, and Cy Fox'])(
  'leaves %s alone',
  (name) => expect(splitName(name)).toEqual({ title: name }),
);

it('reads a class year', () => {
  expect(['2011', '’11', '76', 'Class of 2011', 'Spring', ''].map(readYear)).toEqual([2011, 2011, 1976, 2011, null, null]);
});
