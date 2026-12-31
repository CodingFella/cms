import { describe, expect, it } from 'vitest';
import { fieldError, itemError, nestedErrors } from '@/utils/fieldErrors';

const errors = { headline: 'Missing', 'items.1.heading': 'Required', 'itemsExtra.0.x': 'Other' };

describe('fieldErrors', () => {
  it('picks out the messages inside a field', () => {
    expect(nestedErrors(errors, 'items')).toEqual({ '1.heading': 'Required' });
  });

  it("gives a field's own message, or says where the first nested one is", () => {
    expect(fieldError(errors, 'headline')).toBe('Missing');
    expect(fieldError(errors, 'items')).toBe('Item 2, heading: Required');
    expect(fieldError(errors, 'subhead')).toBeUndefined();
    expect(fieldError({ 'items.0.body.2.title': 'Required' }, 'items')).toBe('Item 1, body title: Required');
  });

  it('says where the first one of an item is', () => {
    const fields = { body: { label: 'Content' } };
    expect(itemError({ body: 'Required' }, fields)).toBe('Content: Required');
    expect(itemError({ 'body.2.title': 'Required' }, fields)).toBe('Content, title: Required');
    expect(itemError({}, fields)).toBeUndefined();
  });
});
