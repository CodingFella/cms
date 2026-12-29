// editor/src/pages/PagesSection.jsx

import { useOutletContext } from 'react-router-dom';
import CompositionEditor from '@/pages/CompositionEditor';

export default function PagesSection() {
  const { pageMap, refreshPages, preview } = useOutletContext();
  return (
    <CompositionEditor
      kind="page"
      pageMap={pageMap}
      onChanged={refreshPages}
      preview={preview}
    />
  );
}
