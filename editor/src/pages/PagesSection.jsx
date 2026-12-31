// editor/src/pages/PagesSection.jsx

import { useOutletContext, useParams } from 'react-router-dom';
import CompositionEditor from '@/pages/CompositionEditor';

/** @param {'body'|'sidebar'|'department'} [part] - What to edit of the open page */
export default function PagesSection({ part = 'body' }) {
  const { pageMap, refreshPages, orderCount, preview, setOpenErrors } = useOutletContext();
  const { id } = useParams();
  return (
    <CompositionEditor
      // The unsaved details of one department must not end up on another page.
      key={part === 'department' ? `department-${id}` : 'page'}
      kind="page"
      part={part}
      pageMap={pageMap}
      onChanged={refreshPages}
      onErrorCounts={setOpenErrors}
      orderCount={orderCount}
      preview={preview}
    />
  );
}
