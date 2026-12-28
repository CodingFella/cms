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
  return `${controlClass(error)} h-10 px-3.75 outline-none placeholder:text-ink-faint disabled:bg-panel disabled:text-ink-muted`;
}

/** The large title at the top of a page, layout or content type. */
export const titleInputClass =
  'w-full border-b border-transparent bg-transparent text-[32px] font-medium leading-10 outline-none placeholder:text-ink-faint enabled:hover:border-line-control focus:border-ink';
