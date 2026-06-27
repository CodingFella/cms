// editor/src/pages/PageEditor.jsx

import { useParams } from 'react-router-dom';
import { useApi } from '@/hooks/useApi';
import { usePageEntry } from '@/hooks/usePageEntry';
import { usePageBlocks } from '@/hooks/usePageBlocks';
import { useApprove } from '@/hooks/useApprove';
import { needsApproval } from '@/utils/status';
import PageHeader from '@/components/PageHeader';
import CompositionCanvas from '@/components/CompositionCanvas';
import ApprovalBar from '@/components/ApprovalBar';
import Breadcrumb from '@/components/page-tree/Breadcrumb';

export default function PageEditor({
  selectedPage,
  pageMap,
  onNavigate,
  onRootClick,
}) {
  const { id } = useParams();
  const api = useApi();
  const { page, setPage, loading, error } = usePageEntry(id);
  const { blocks, updateBlock, loading: blocksLoading } = usePageBlocks(page);
  const { approve, approving } = useApprove(page, setPage);

  // temp
  const onDelete = () => console.log('Delete function');

  // Save a partial set of page fields (title, layout, ...) merged onto the rest.
  async function handleSaveFields(partial) {
    try {
      const data = await api(`/editor/entries/page/${id}`, {
        method: 'PUT',
        body: { fields: { ...page.fields, ...partial } },
      });
      setPage(data.data);
    } catch (err) {
      console.error('Save page fields failed:', err);
    }
  }

  if (!id) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-500">
        Select a page from the tree
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-500">
        Loading...
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex items-center justify-center text-red-600">
        {error}
      </div>
    );
  }

  if (!page) return null;

  const canApprove =
    needsApproval(page) || blocks.some((b) => needsApproval(b.entry));

  // Most recent save across the page and its blocks. ISO strings sort
  // chronologically, so the max string is the latest timestamp.
  const lastSavedAt = [
    page.updated_at,
    ...blocks.map((b) => b.entry?.updated_at),
  ]
    .filter(Boolean)
    .sort()
    .at(-1);

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <Breadcrumb
        selectedPage={selectedPage}
        pageMap={pageMap}
        onNavigate={onNavigate}
        onRootClick={onRootClick}
      />
      <div className="flex-1 overflow-y-auto">
        <PageHeader
          entry={page}
          onSaveFields={handleSaveFields}
          onDelete={onDelete}
        />
        <div className="px-8 pb-8">
          <CompositionCanvas
            page={page}
            blocks={blocks}
            blocksLoading={blocksLoading}
            onPageSaved={setPage}
            onBlockSaved={updateBlock}
          />
        </div>
      </div>

      <ApprovalBar
        canApprove={canApprove}
        onApprove={approve}
        approving={approving}
        lastSavedAt={lastSavedAt}
      />
    </div>
  );
}
