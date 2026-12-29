// editor/src/pages/PagesSection.jsx

import { useOutletContext } from 'react-router-dom';
import CompositionEditor from '@/pages/CompositionEditor';

/** @param {'body'|'sidebar'} [part] - What to edit of the open page */
export default function PagesSection({ part = 'body' }) {
  const { pageMap, refreshPages, orderCount, preview } = useOutletContext();
  return (
    <CompositionEditor
      kind="page"
      part={part}
      pageMap={pageMap}
      onChanged={refreshPages}
      orderCount={orderCount}
      preview={preview}
    />
  );
}
