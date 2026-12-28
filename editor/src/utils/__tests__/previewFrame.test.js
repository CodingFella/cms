import { describe, it, expect } from 'vitest';
import { previewFrame } from '@/utils/previewFrame';

const panel = { width: 720, height: 800 };

describe('previewFrame', () => {
  it('fills the panel at full size by default', () => {
    expect(previewFrame('fit', panel)).toEqual({ ...panel, scale: 1, x: 0, y: 0 });
  });

  it('scales a desktop down to the panel and fills its height', () => {
    expect(previewFrame('desktop', panel)).toEqual({
      width: 1440, height: 1600, scale: 0.5, x: 0, y: 0,
    });
  });

  it('centers a phone at its real size', () => {
    expect(previewFrame('phone', panel)).toEqual({
      width: 375, height: 667, scale: 1, x: 172.5, y: 20,
    });
  });

  it('stays finite before the panel has been measured', () => {
    const frame = previewFrame('phone', { width: 0, height: 0 });
    expect(Object.values(frame).every(Number.isFinite)).toBe(true);
  });
});
