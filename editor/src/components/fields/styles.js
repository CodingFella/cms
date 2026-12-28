// editor/src/components/fields/styles.js

/** Border, fill and shadow shared by every boxed control. */
export function controlClass(error) {
  return `w-full rounded-control border bg-white shadow-control transition-colors ${
    error
      ? 'border-danger'
      : 'border-line-control hover:border-ink-faint focus-within:border-ink'
  }`;
}

/** A single-line control: text, number and date inputs, and selects. */
export function inputClass(error) {
  return `${controlClass(error)} h-10 px-3.75 outline-none placeholder:text-ink-faint disabled:bg-panel disabled:text-ink-faint`;
}
