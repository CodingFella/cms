// editor/src/components/StatusBadge.jsx

import { getDisplayStatus } from '@/utils/status';

/**
 * StatusBadge — letter + colored dot derived from an entry's status.
 * P = Published, M = Modified, U = Unpublished, D = Deleted.
 *
 * @param {Object} entry - The entry to derive status from.
 */
export default function StatusBadge({ entry, size = 'sm' }) {
  const status = getDisplayStatus(entry);

  const sizes = {
    sm: { text: 'text-xs', dot: 'w-1.5 h-1.5' },
    md: { text: 'text-sm', dot: 'w-2 h-2' },
    lg: { text: 'text-base', dot: 'w-2.5 h-2.5' },
  };

  const s = sizes[size] || sizes.sm;

  return (
    <span
      className="inline-flex items-center gap-1 shrink-0"
      title={status.label}
    >
      <span className={`${s.text} font-medium leading-none ${status.text}`}>
        {status.letter}
      </span>
      <span className={`inline-block w-1.5 h-1.5 rounded-full ${s.dot} ${status.bg}`} />
    </span>
  );
}
