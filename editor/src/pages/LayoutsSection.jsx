// editor/src/pages/LayoutsSection.jsx
// layout editor and manager

import { useParams, useNavigate } from 'react-router-dom';
import { useApi } from '@/hooks/useApi';
import { useLayoutList } from '@/hooks/useLayoutList';
import LayoutList from '@/components/layouts/LayoutList';
import CompositionEditor from '@/pages/CompositionEditor';

export default function LayoutsSection() {
  const { id } = useParams();
  const navigate = useNavigate();
  const api = useApi();
  const { layouts, loading, refresh } = useLayoutList();

  function handleSelect(layout) {
    navigate(`/layouts/${layout.id}`);
  }

  async function handleCreate() {
    try {
      const data = await api('/editor/entries/layout', {
        method: 'POST',
        body: {
          fields: { name: 'New layout', isDefault: false, composition: [] },
        },
      });
      await refresh();
      navigate(`/layouts/${data.data.id}`);
    } catch (err) {
      console.error('Create layout failed:', err);
    }
  }

  return (
    <div className="flex flex-1 overflow-hidden">
      {!loading && (
        <LayoutList
          layouts={layouts}
          selectedId={id}
          onSelect={handleSelect}
          onCreate={handleCreate}
        />
      )}

      <CompositionEditor kind="layout" onChanged={refresh} />
    </div>
  );
}