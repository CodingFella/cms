// editor/src/pages/LayoutsSection.jsx

import { useOutletContext } from 'react-router-dom';
import CompositionEditor from '@/pages/CompositionEditor';

export default function LayoutsSection() {
  const { refreshLayouts, setOpenErrors } = useOutletContext();
  return (
    <CompositionEditor kind="layout" onChanged={refreshLayouts} onErrorCounts={setOpenErrors} />
  );
}
