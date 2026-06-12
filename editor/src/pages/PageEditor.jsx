// editor/src/pages/PageEditor.jsx

import { useParams } from 'react-router-dom';
import { usePageEntry } from '@/hooks/usePageEntry';
import { usePageBlocks } from '@/hooks/usePageBlocks';
import { useApprove } from '@/hooks/useApprove';
import { needsApproval } from '@/utils/status';
import PageHeader from '@/components/PageHeader';
import CompositionCanvas from '@/components/CompositionCanvas';
import ApprovalBar from '@/components/ApprovalBar';

export default function PageEditor() {
  const { id } = useParams();
  const { page, setPage, loading, error } = usePageEntry(id);
  const { blocks, updateBlock, loading: blocksLoading } = usePageBlocks(page);
  const { approve, approving } = useApprove(page, handleApproved);

  // temp
  const onDelete = () => console.log('Delete function');

  // After approve, the page + its blocks are all approved. Refresh page state;
  // the block refetch follows from the page object changing.
  function handleApproved(updatedPage) {
    setPage(updatedPage);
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

  // The page needs approval if the page itself or ANY of its blocks is not Published.
  const canApprove =
    needsApproval(page) || blocks.some((b) => needsApproval(b.entry));

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto">
        <PageHeader entry={page} onDelete={onDelete} />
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

      {/* Sticky approval bar */}
      <ApprovalBar
        canApprove={canApprove}
        onApprove={approve}
        approving={approving}
      />
    </div>
  );
}