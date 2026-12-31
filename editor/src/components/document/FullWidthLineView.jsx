// editor/src/components/document/FullWidthLineView.jsx

import { NodeViewWrapper, useEditorState } from '@tiptap/react';
import { usePageDocumentContext } from '@/contexts/PageDocumentContext';
import { useNodeDrag } from '@/hooks/useNodeDrag';
import DragGhost from '@/components/DragGhost';
import RowHandle from '@/components/RowHandle';
import { FitWidthIcon } from '@/components/icons';
import { FULL_WIDTH_KEY, idleReason } from './fullWidthLine';

const LABEL = 'Full width from here';
const NAME = 'Full width line';

/** FullWidthLineView - the line in the page document where the full width starts. */
export default function FullWidthLineView({ editor }) {
  const { editable, hasSidebar, openMenu, setOpenMenu, canMoveBlock, moveBlock, removeBlock } =
    usePageDocumentContext();
  const { ref, ghostRef, dragging } = useNodeDrag();
  const reason = useEditorState({ editor, selector: ({ editor }) => idleReason(editor, hasSidebar) });
  const menuOpen = openMenu === FULL_WIDTH_KEY && !dragging;

  return (
    <NodeViewWrapper>
      <div
        ref={ref}
        data-row
        data-drag-handle={editable || undefined}
        className={`relative flex items-center gap-2.5 rounded-sm text-xs font-medium whitespace-normal text-ink-muted ${
          editable ? 'cursor-grab hover:text-ink' : ''
        } ${dragging ? 'opacity-40' : ''}`}
      >
        <DragGhost ref={ghostRef} label={LABEL} className="fixed top-0 -left-[200vw]" />
        {editable && (
          <RowHandle
            native
            name={NAME}
            dragging={dragging}
            open={menuOpen}
            onOpenChange={(open) => setOpenMenu(FULL_WIDTH_KEY, open)}
            canMoveUp={menuOpen && canMoveBlock(FULL_WIDTH_KEY, -1)}
            canMoveDown={menuOpen && canMoveBlock(FULL_WIDTH_KEY, 1)}
            onMove={(direction) => moveBlock(FULL_WIDTH_KEY, direction)}
            onRemove={(byTouch) => removeBlock(FULL_WIDTH_KEY, NAME, byTouch)}
            className="-top-1 -left-7.25 h-8 w-7.25"
          />
        )}
        <span className="h-px flex-1 bg-line-strong" aria-hidden="true" />
        <FitWidthIcon className="size-3.5" />
        <span className="py-1">
          {LABEL}
          {reason && <span className="font-normal"> ({reason})</span>}
        </span>
        <span className="h-px flex-1 bg-line-strong" aria-hidden="true" />
      </div>
    </NodeViewWrapper>
  );
}
