import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import BlockFrame from '@/components/preview/BlockFrame';

const frames = () => [...document.querySelectorAll('iframe')];
const shown = () => frames().filter((f) => !f.hasAttribute('aria-hidden')).map((f) => f.srcdoc);
const report = (frame, data) =>
  act(() => {
    window.dispatchEvent(new MessageEvent('message', { source: frame.contentWindow, data }));
  });

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('keeps showing the last version until the next is ready, which goes on where it was', () => {
  const { rerender } = render(<BlockFrame html="one" />);
  report(frames()[0], { type: 'ready', scroll: 0, items: [] });
  expect(shown()).toEqual(['one']);
  report(frames()[0], { type: 'state', scroll: 40, items: [[false, true]] });

  rerender(<BlockFrame html="two" />);
  expect(shown()).toEqual(['one']);
  const next = frames()[1];
  const post = vi.spyOn(next.contentWindow, 'postMessage').mockImplementation(() => {});
  report(next, { type: 'loaded' });
  expect(post).toHaveBeenCalledWith({ type: 'restore', last: { scroll: 40, items: [[false, true]] } }, '*');
  report(next, { type: 'ready', scroll: 40, items: [[false, true]] });
  expect(shown()).toEqual(['two']);
  expect(frames()).toHaveLength(1);
});

it('drops a version that a newer one overtakes', () => {
  const { rerender } = render(<BlockFrame html="one" />);
  report(frames()[0], { type: 'ready' });
  rerender(<BlockFrame html="two" />);
  rerender(<BlockFrame html="three" />);
  expect(frames().map((f) => f.srcdoc)).toEqual(['one', 'three']);
});

it('shows a version that never reports', () => {
  render(<BlockFrame html="one" />);
  expect(shown()).toEqual([]);
  act(() => vi.advanceTimersByTime(3000));
  expect(shown()).toEqual(['one']);
});

it('ignores messages from elsewhere', () => {
  render(<BlockFrame html="one" />);
  act(() => {
    window.dispatchEvent(new MessageEvent('message', { source: window, data: { type: 'ready' } }));
  });
  expect(shown()).toEqual([]);
});
