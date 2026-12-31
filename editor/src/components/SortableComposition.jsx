// editor/src/components/SortableComposition.jsx

import { useSortableRow } from '@/hooks/useSortableList';
import DropLine from '@/components/DropLine';
import RowHandle from '@/components/RowHandle';
import SortableList from '@/components/SortableList';
import EntryCard from '@/components/blocks/EntryCard';
import { moveByKey } from '@/utils/sorting';
import { findErrors, isDraft } from '@/utils/validate';

// Sentinel id for the layout's page-content slot (a sortable row, not a block).
export const SLOT_ID = '__slot__';
const SLOT_LABEL = 'Page content';

/** Where page content goes: a row that moves among the blocks like one of them. */
function SortableSlot({ index, editable, dropEdge, ...moves }) {
  const { ref, handleRef, isDragging } = useSortableRow({
    id: SLOT_ID,
    index,
    disabled: !editable,
  });
  return (
    <div
      ref={ref}
      data-row
      className={`relative flex min-h-15 items-center justify-center rounded-md border border-dashed border-line-strong px-4 text-ink-muted transition-opacity ${
        isDragging ? 'opacity-45' : ''
      }`}
    >
      <DropLine edge={dropEdge} />
      {editable && (
        <RowHandle
          ref={handleRef}
          name={SLOT_LABEL}
          dragging={isDragging}
          className="-left-7.25 top-3.25 h-8 w-7.25"
          {...moves}
        />
      )}
      Page content appears here
    </div>
  );
}

function SortableBlock({
  block,
  index,
  schema,
  byId,
  shownErrors,
  editable,
  dropEdge,
  onBlockSaved,
  onRemove,
  ...moves
}) {
  const { ref, handleRef, isDragging } = useSortableRow({
    id: block.id,
    index,
    disabled: !editable,
  });
  const name = schema?.label || 'Block';
  const handle = editable && (
    <RowHandle
      ref={handleRef}
      name={name}
      dragging={isDragging}
      onRemove={onRemove}
      {...moves}
    />
  );

  // A block whose entry failed to load still occupies its slot in the
  // composition — render a placeholder rather than crashing the whole editor.
  if (!block.entry) {
    return (
      <div
        ref={ref}
        data-row
        onKeyDown={(event) => editable && moveByKey(event, moves.onMove)}
        className="relative rounded-md border border-dashed border-danger/50 bg-danger/5 px-4 py-2.5 text-danger-ink"
      >
        <DropLine edge={dropEdge} />
        {handle}
        This block could not be loaded ({block.id}).
      </div>
    );
  }

  return (
    <EntryCard
      entry={block.entry}
      schema={schema}
      name={name}
      saveType="block"
      defaultExpanded
      errorsOf={(fields, dirty) =>
        shownErrors.shown(
          block.id,
          dirty || isDraft(block.entry) ? findErrors(schema, fields, byId) : {},
        )
      }
      eventsFor={(errors) => shownErrors.eventsFor(block.id, errors)}
      onSaved={(blockId, updated) => onBlockSaved?.(blockId, updated)}
      rowRef={ref}
      handle={handle}
      onMove={editable ? moves.onMove : undefined}
      dragging={isDragging}
      dropEdge={dropEdge}
    />
  );
}

/**
 * SortableComposition - a layout's blocks and its page-content slot, which can be
 * put in another order. A page's body is a PageDocument instead.
 *
 * @param {Array}    items     - [{ id, kind:'block'|'slot', block?, row? }]
 * @param {Object}   byId      - content types keyed by content_type_id
 * @param {Object}   shownErrors - From useShownErrors
 * @param {boolean}  editable  - Whether blocks can be moved and removed
 * @param {Function} onReorder - (movedItems) => void; parent rebuilds its save
 * @param {Function} onBlockSaved
 * @param {Function} onRemoveBlock - (blockId, label) => void
 */
export default function SortableComposition({
  items,
  byId,
  shownErrors,
  editable,
  onReorder,
  onBlockSaved,
  onRemoveBlock,
}) {
  const schemaOf = (item) => byId[item.block.entry?.content_type_id]?.schema;
  const labelOf = (item) =>
    item.kind === 'slot' ? SLOT_LABEL : schemaOf(item)?.label || 'Block';

  return (
    <SortableList items={items} onReorder={onReorder} labelOf={labelOf}>
      {(rowProps) => (
        <div className="flex flex-col gap-2.5">
          {items.map((item, index) =>
            item.kind === 'slot' ? (
              <SortableSlot key={item.id} editable={editable} {...rowProps(index)} />
            ) : (
              <SortableBlock
                key={item.id}
                block={item.block}
                schema={schemaOf(item)}
                byId={byId}
                shownErrors={shownErrors}
                editable={editable}
                onBlockSaved={onBlockSaved}
                onRemove={() => onRemoveBlock(item.id, labelOf(item))}
                {...rowProps(index)}
              />
            ),
          )}
        </div>
      )}
    </SortableList>
  );
}
