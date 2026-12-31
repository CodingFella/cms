// editor/src/components/document/EmbeddedBlock.jsx

import { useEffect, useRef, useState } from 'react';
import { NodeViewWrapper } from '@tiptap/react';
import { usePageDocumentContext } from '@/contexts/PageDocumentContext';
import DragGhost from '@/components/DragGhost';
import RowHandle from '@/components/RowHandle';
import EntryCard from '@/components/blocks/EntryCard';
import BackgroundSwatches from '@/components/document/BackgroundSwatches';
import { NO_BACKGROUND } from '@/components/document/blockBackground';

/** EmbeddedBlock - a content-type block inside the page document. */
export default function EmbeddedBlock({ node, selected }) {
  const {
    getEmbed,
    changeEmbed,
    eventsFor,
    collapsed,
    setCollapsed,
    editable,
    openMenu,
    setOpenMenu,
    canMoveBlock,
    moveBlock,
    removeBlock,
    backgrounds,
    setBlockBackground,
    flat,
  } = usePageDocumentContext();
  const { key, type, background } = node.attrs;
  const { entry, schema, fields, errors } = getEmbed(key, type);
  const name = schema?.label || 'Block';
  const menuOpen = openMenu === key;
  const ref = useRef(null);
  const ghostRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  // Tiptap uses the whole card, forms and all, as the drag image. On `document`
  // so it runs after Tiptap's own handler.
  useEffect(() => {
    function onDragStart(event) {
      if (!ref.current || event.target !== ref.current.closest('[draggable]')) return;
      // Selecting text past the edge of its field also starts a drag, which Tiptap
      // cancels. No `dragend` follows then, so the block would stay faded.
      if (event.defaultPrevented) return;
      event.dataTransfer?.setDragImage(ghostRef.current, -10, 20);
      // Later, because Chrome ends a drag whose source changes as it starts.
      setTimeout(() => setDragging(true));
    }
    const onDragEnd = () => setTimeout(() => setDragging(false));
    document.addEventListener('dragstart', onDragStart);
    document.addEventListener('dragend', onDragEnd);
    return () => {
      document.removeEventListener('dragstart', onDragStart);
      document.removeEventListener('dragend', onDragEnd);
    };
  }, []);

  // Or the menu would be back after the drop.
  useEffect(() => {
    if (dragging && menuOpen) setOpenMenu(key, false);
  });

  const handle = editable && (
    <RowHandle
      native
      name={name}
      dragging={dragging}
      open={menuOpen}
      onOpenChange={(open) => setOpenMenu(key, open)}
      canMoveUp={menuOpen && canMoveBlock(key, -1)}
      canMoveDown={menuOpen && canMoveBlock(key, 1)}
      onMove={(direction) => moveBlock(key, direction)}
      onRemove={(byTouch) => removeBlock(key, name, byTouch)}
    >
      {backgrounds.length > 0 && schema && !schema.ownBackground && (
        <BackgroundSwatches
          backgrounds={backgrounds}
          current={background || NO_BACKGROUND}
          onSelect={(value) => setBlockBackground(key, value)}
        />
      )}
    </RowHandle>
  );

  return (
    <NodeViewWrapper>
      <div
        ref={ref}
        className={`rounded-md text-ui whitespace-normal ${
          selected ? `outline-2 outline-sky ${flat ? 'outline-offset-8' : 'outline-offset-2'}` : ''
        }`}
      >
        {/* The browser takes a picture of it, so it must be drawn, but out of sight. */}
        <DragGhost ref={ghostRef} label={name} className="fixed top-0 -left-[200vw]" />
        {entry ? (
          <EntryCard
            // Tiptap may reuse this view for another block, so card state that
            // should follow the block is keyed or held by the document.
            key={key}
            entry={entry}
            schema={schema}
            name={name}
            expanded={!collapsed[key]}
            onExpandedChange={(open) => setCollapsed(key, !open)}
            fields={fields}
            errors={errors}
            events={eventsFor(key, errors)}
            onFieldsChange={(next) => changeEmbed(key, next)}
            handle={handle}
            flat={flat}
            onMove={editable ? (direction) => moveBlock(key, direction) : undefined}
            dragging={dragging}
          />
        ) : (
          <div
            data-row
            className="relative rounded-md border border-dashed border-danger/50 bg-danger/5 px-4 py-2.5 text-danger-ink"
          >
            {handle}
            This block could not be loaded ({key}).
          </div>
        )}
      </div>
    </NodeViewWrapper>
  );
}
