// editor/src/components/fields/SectionPath.jsx

import { getPagePath, treeLabel } from '@/hooks/usePageTree';

/**
 * SectionPath - where a page is: "School of Engineering › News". Its name alone
 * could be that of any department's page.
 *
 * @param {string}  id
 * @param {Object}  pageMap  - Empty until the tree has loaded
 * @param {boolean} [oneLine] - Cut off the first pages above it instead of wrapping
 */
export default function SectionPath({ id, pageMap, oneLine }) {
  const names = getPagePath(id, pageMap).map(treeLabel);
  if (!names.length) return Object.keys(pageMap).length ? 'Deleted page' : '...';
  const above = names.slice(0, -1).map((name) => `${name} › `).join('');

  if (!oneLine) {
    return (
      <span className="wrap-anywhere">
        <span className="text-ink-muted">{above}</span>
        <span className="font-medium">{names.at(-1)}</span>
      </span>
    );
  }
  return (
    <span className="flex whitespace-pre" title={above + names.at(-1)}>
      {/* Right to left, so that the start is cut off: the pages nearest to it say the most. */}
      <span dir="rtl" className="min-w-0 overflow-hidden text-ellipsis text-ink-muted">
        <bdi dir="ltr">{above.trimEnd()}</bdi>
      </span>
      <span className={`max-w-7/10 shrink-0 truncate font-medium ${above ? 'pl-1' : ''}`}>{names.at(-1)}</span>
    </span>
  );
}
