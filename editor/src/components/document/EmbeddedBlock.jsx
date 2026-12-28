// editor/src/components/document/EmbeddedBlock.jsx

import { useEffect, useRef } from 'react';
import { NodeViewWrapper } from '@tiptap/react';
import { usePageDocumentContext } from '@/contexts/PageDocumentContext';
import EntryCard from '@/components/blocks/EntryCard';

/** EmbeddedBlock - a content-type block inside the page document. */
export default function EmbeddedBlock({ node, selected, deleteNode }) {
  const { getEmbed, changeEmbed, collapsed, setCollapsed, order, editable } = usePageDocumentContext();
  const { key, type } = node.attrs;
  const { entry, schema, fields, errors } = getEmbed(key, type);
  const ref = useRef(null);

  // Drag just the header: Tiptap uses the whole card, forms and all, as the
  // drag image. On `document` so it runs after Tiptap's own handler.
  useEffect(() => {
    function useHeaderAsDragImage(event) {
      if (!ref.current || event.target !== ref.current.closest('[draggable]')) return;
      const header = ref.current.querySelector('[data-drag-handle]')?.parentElement;
      if (header) event.dataTransfer?.setDragImage(header, 20, 20);
    }
    document.addEventListener('dragstart', useHeaderAsDragImage);
    return () => document.removeEventListener('dragstart', useHeaderAsDragImage);
  }, []);

  return (
    <NodeViewWrapper>
      <div
        ref={ref}
        className={`rounded text-ui whitespace-normal ${
          selected ? 'outline-2 outline-offset-2 outline-sky' : ''
        }`}
      >
        {entry ? (
          <EntryCard
            // Tiptap may reuse this view for another block, so card state that
            // should follow the block is keyed or held by the document.
            key={key}
            entry={entry}
            schema={schema}
            name={schema?.label || 'Block'}
            number={order.indexOf(key) + 1}
            expanded={!collapsed[key]}
            onExpandedChange={(open) => setCollapsed(key, !open)}
            fields={fields}
            errors={errors}
            onFieldsChange={(next) => changeEmbed(key, next)}
            onDelete={editable ? deleteNode : undefined}
            drag={editable ? { native: true } : undefined}
          />
        ) : (
          <div className="rounded border border-dashed border-danger/50 bg-danger/5 px-4 py-2.5 text-danger-ink">
            This block could not be loaded ({key}).
          </div>
        )}
      </div>
    </NodeViewWrapper>
  );
}
