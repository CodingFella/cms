// editor/src/components/AddButton.jsx

import { PlusCircleIcon } from '@/components/icons';

/** AddButton - quiet "add another" action that sits under a list. */
export default function AddButton({ children, ...props }) {
  return (
    <button
      type="button"
      className="flex items-center gap-2 self-start py-1 text-ink-muted hover:text-ink disabled:cursor-not-allowed disabled:text-ink-faint"
      {...props}
    >
      <PlusCircleIcon className="size-5" />
      {children}
    </button>
  );
}
