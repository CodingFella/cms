// server/src/pipeline/__tests__/story.test.js
import { expect, it } from 'vitest';
import driver from '../../../../content-types/story/driver.js';

const summaryOf = (summary, ...texts) => {
  const context = {
    meta: { id: 's' },
    loadTerms: () => [],
    loadEntry: (type, id) => ({ body: texts[id] }),
  };
  return driver({ summary, body: texts.map((_, blockId) => ({ row: [{ blockId }] })) }, context).summary;
};

it('shows the summary above the text, unless the text opens with it', () => {
  const summary = 'Ann & Bo won a prize.';
  expect(summaryOf(summary, '<p>It was a long day.</p>')).toBe(summary);
  expect(summaryOf(summary)).toBe(summary);
  expect(summaryOf(summary, '<p><strong>Ann &amp; Bo</strong> won a prize. More.</p>')).toBe('');
  expect(summaryOf(summary, '<p>Writer</p>', '<p>Ann &amp; Bo won a prize.</p>')).toBe('');
  expect(summaryOf('', '<p>Text</p>')).toBe('');
});
