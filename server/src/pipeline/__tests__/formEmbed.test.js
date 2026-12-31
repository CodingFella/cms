// The Form block, which shows a form of another service in a frame.

import { expect, it } from 'vitest';
import driver from '../../../../content-types/form-embed/driver.js';

const context = { siteConfig: { formHosts: ['forms.example.com'] } };
const run = (fields) => driver({ title: 'Contact form', ...fields }, context);

it('only shows forms of the services in site.config.json in a frame', () => {
  expect(run({ url: 'https://forms.example.com/1' }).isEmbedded).toBe(true);
  expect(run({ url: 'https://forms.example.com.evil.com/1' })).toMatchObject({
    isEmbedded: false,
    formUrl: 'https://forms.example.com.evil.com/1',
  });
});

it('has no link to an address that is not on https', () => {
  for (const url of ['javascript:alert(1)', 'http://forms.example.com/1', 'forms', undefined]) {
    expect(run({ url })).toMatchObject({ isEmbedded: false, formUrl: undefined });
  }
});

it('has no frame without a title, which screen readers read out', () => {
  expect(run({ url: 'https://forms.example.com/1', title: '' }).isEmbedded).toBe(false);
});
