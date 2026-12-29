import { describe, expect, it } from 'vitest';
import { dropShiftedErrors, fieldError, nestedErrors } from '@/utils/fieldErrors';

const errors = { headline: 'Missing', 'items.1.heading': 'Required', 'itemsExtra.0.x': 'Other' };

describe('fieldErrors', () => {
  it('picks out the messages inside a field', () => {
    expect(nestedErrors(errors, 'items')).toEqual({ '1.heading': 'Required' });
  });

  it("gives a field's own message, or says where the first nested one is", () => {
    expect(fieldError(errors, 'headline')).toBe('Missing');
    expect(fieldError(errors, 'items')).toBe('Item 2, heading: Required');
    expect(fieldError(errors, 'subhead')).toBeUndefined();
  });

  it('drops item messages only when their list got shorter', () => {
    const before = { items: [{}, {}] };
    expect(dropShiftedErrors(errors, before, { items: [{}] })).toEqual({
      headline: 'Missing',
      'itemsExtra.0.x': 'Other',
    });
    expect(dropShiftedErrors(errors, before, { items: [{}, {}] })).toEqual(errors);
    expect(dropShiftedErrors(undefined, before, before)).toBeUndefined();
  });
});
