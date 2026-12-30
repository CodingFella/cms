import { afterEach, describe, expect, it, vi } from 'vitest';
import { swapPage } from '@/utils/swapPage';

const page = (title, body, css = '/main.css') =>
  `<!doctype html><html lang="en"><head><title>${title}</title><link rel="stylesheet" href="${css}"></head><body>${body}</body></html>`;

const blank = () => document.implementation.createHTMLDocument('');
const visibility = (doc) => doc.documentElement.style.visibility;
const settle = () => new Promise((resolve) => setTimeout(resolve));
const loaded = (doc) => doc.querySelector('link').dispatchEvent(new Event('load'));

afterEach(() => vi.useRealTimers());

describe('swapPage', () => {
  it('hides a page until its stylesheets have loaded', async () => {
    const doc = blank();
    swapPage(doc, page('One', '<p>Hello</p>'));
    await settle();
    expect(doc.body.textContent).toBe('Hello');
    expect(visibility(doc)).toBe('hidden');

    loaded(doc);
    await settle();
    expect(visibility(doc)).toBe('');
  });

  it('keeps the loaded stylesheet when only the title and content change', async () => {
    const doc = blank();
    swapPage(doc, page('One', 'a'));
    loaded(doc);
    await settle();
    const link = doc.querySelector('link');

    swapPage(doc, page('Two', 'b'));
    expect(doc.querySelector('link')).toBe(link);
    expect(doc.title).toBe('Two');
    expect(doc.body.textContent).toBe('b');
    expect(visibility(doc)).toBe('');
  });

  it('keeps a stylesheet for browsers without scripts, which the preview is one of', async () => {
    const doc = blank();
    const withFonts = (title) =>
      page(title, 'a').replace('</head>', '<noscript><link rel="stylesheet" href="/fonts.css"></noscript></head>');
    swapPage(doc, withFonts('One'));
    const fonts = doc.querySelector('noscript link');
    expect(fonts).not.toBeNull();

    swapPage(doc, withFonts('Two'));
    expect(doc.querySelectorAll('noscript link')).toHaveLength(1);
    expect(doc.querySelector('noscript link')).toBe(fonts);
    expect(doc.title).toBe('Two');
  });

  it('shows the page anyway if a stylesheet never answers', async () => {
    vi.useFakeTimers();
    const doc = blank();
    swapPage(doc, page('One', 'a'));
    await vi.advanceTimersByTimeAsync(1500);
    expect(visibility(doc)).toBe('');
  });
});
