// editor/src/test-setup.js
//
// jsdom is missing a few browser APIs that @dnd-kit reaches for at import time.
// Stubbing them lets components that mount SortableComposition be tested; drag
// behaviour itself still can't be exercised here (no layout engine).

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

class IntersectionObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

globalThis.ResizeObserver ??= ResizeObserverStub;
globalThis.IntersectionObserver ??= IntersectionObserverStub;
// ProseMirror makes one to paste HTML by itself.
globalThis.ClipboardEvent ??= class ClipboardEvent extends Event {};
globalThis.matchMedia ??= () => ({
  matches: false,
  addEventListener() {},
  removeEventListener() {},
});
