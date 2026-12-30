// editor/src/utils/__tests__/links.test.js

import { describe, it, expect } from 'vitest';
import { describeUrl, isPageUrl, toHref } from '@/utils/links';

describe('toHref', () => {
  it.each([
    ['https://www.scu.edu/map/', 'https://www.scu.edu/map/'],
    [' /academics/research ', '/academics/research'],
    ['#fees', '#fees'],
    ['scu.edu/map', 'https://scu.edu/map'],
    ['hub@scu.edu', 'mailto:hub@scu.edu'],
    ['mailto:hub@scu.edu', 'mailto:hub@scu.edu'],
    ['research', null],
    ['graduate research', null],
    ['javascript:alert(1)', null],
    ['', null],
  ])('%j is %j', (text, href) => {
    expect(toHref(text)).toBe(href);
  });
});

describe('describeUrl', () => {
  it.each([
    ['https://www.scu.edu/map/', 'scu.edu', 'https://www.scu.edu/map/'],
    ['mailto:hub@scu.edu', 'Email', 'hub@scu.edu'],
    ['tel:+14085544000', 'Phone', '+14085544000'],
    ['#fees', 'Place on this page', '#fees'],
    ['/uploads/med_1/a.jpg', 'File', '/uploads/med_1/a.jpg'],
  ])('names %s', (url, name, address) => {
    expect(describeUrl(url)).toEqual({ name, address });
    expect(isPageUrl(url)).toBe(false);
  });

  it('leaves paths to pages of this site', () => {
    expect(isPageUrl('/')).toBe(true);
    expect(isPageUrl('/academics')).toBe(true);
    expect(isPageUrl('//example.com')).toBe(false);
  });
});
