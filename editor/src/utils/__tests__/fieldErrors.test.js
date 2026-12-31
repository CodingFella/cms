import { describe, expect, it } from 'vitest';
import { fieldError, nestedErrors } from '@/utils/fieldErrors';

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
});
