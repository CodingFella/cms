// editor/src/components/fields/ArrayField.jsx

import { useState } from 'react';
import { FieldRenderer } from './FieldRenderer';
import AddButton from '@/components/AddButton';
import DropLine from '@/components/DropLine';
import RowHandle from '@/components/RowHandle';
import SortableList from '@/components/SortableList';
import { ChevronDown, ChevronRight } from '@/components/icons';
import { usePageDocumentContext } from '@/contexts/PageDocumentContext';
import { useEntryLabels } from '@/hooks/useEntryOptions';
import { useSortableRow } from '@/hooks/useSortableList';
import { itemError, nestedErrors } from '@/utils/fieldErrors';
import { moveByKey } from '@/utils/sorting';
import { withValue } from '../../../../server/src/content.js';
import { Field } from './Field';
import { SetAllField } from './SetAllField';

// Derive a row title from the item's first text-like sub-field, else from the entry
// it refers to, else "Item N".
function itemTitle(item, itemFields, index, entryLabels, headings) {
  for (const [fieldName, fs] of Object.entries(itemFields)) {
    const val = item[fieldName];
    const text =
      fs.type === 'heading'
        ? typeof val === 'string'
          ? val
          : val?.text
        : ['text', 'longText', 'url'].includes(fs.type)
          ? typeof val === 'string'
            ? val
            : (val && headings?.find(val)?.text) || val?.text // a link to a heading
          : null;
    if (text && text.trim()) return text;
  }
  const [reference] = referenceIn(itemFields) || [];
  return entryLabels?.get(item[reference]) || `Item ${index + 1}`;
}

/** The first field of the items that picks another entry: [name, schema]. */
const referenceIn = (itemFields) =>
  Object.entries(itemFields).find(([, { type }]) => type === 'reference');

/** An item's option for a `setAll` field. Items from before the field have none. */
const optionOf = (item, fieldName, fieldSchema) => item[fieldName] || fieldSchema.default;

/** One item: a row with its title, and its fields below while it is open. */
function ItemRow({
  id,
  index,
  name,
  title,
  note,
  item,
  itemFields,
  errors,
  open,
  onToggle,
  onChange,
  onRemove,
  keepReason,
  focusOnMount,
  movable,
  dropEdge,
  onMove,
  canMoveUp,
  canMoveDown,
}) {
  const { ref, handleRef, isDragging } = useSortableRow({ id, index, disabled: !movable });
  const firstError = itemError(errors, itemFields);

  return (
    <div
      ref={ref}
      role="listitem"
      data-row
      className={`relative border-line not-first:border-t ${isDragging ? 'opacity-45' : ''}`}
    >
      <DropLine edge={dropEdge} flush />
      {(movable || onRemove || keepReason) && (
        <RowHandle
          ref={handleRef}
          name={title}
          dragging={isDragging}
          onMove={movable ? onMove : undefined}
          canMoveUp={canMoveUp}
          canMoveDown={canMoveDown}
          onRemove={onRemove}
          keepReason={keepReason}
          className="-left-7.25 top-1.5 h-8 w-7.25"
        />
      )}
      <div
        onKeyDown={(event) => movable && moveByKey(event, onMove)}
        className="relative flex min-h-11 items-center gap-3 px-(--card-inset,0px) hover:bg-panel"
      >
        {/* Stretched over the whole row, so all of it toggles. */}
        <button
          type="button"
          onClick={onToggle}
          autoFocus={focusOnMount}
          aria-expanded={open}
          className={`min-w-0 flex-1 truncate text-left before:absolute before:inset-0 focus-visible:outline-none focus-visible:before:outline-2 focus-visible:before:-outline-offset-2 focus-visible:before:outline-ink ${
            open ? 'font-semibold' : 'font-medium'
          }`}
        >
          {title}
        </button>
        {firstError && !open && (
          <span className="max-w-1/2 shrink-0 truncate text-xs text-danger-ink">
            {firstError}
          </span>
        )}
        {note && !open && !firstError && (
          <span className="shrink-0 text-xs text-ink-muted">{note}</span>
        )}
        <span
          className="-mr-2 flex size-7 shrink-0 items-center justify-center text-ink-muted"
          aria-hidden="true"
        >
          {open ? <ChevronDown className="h-2 w-3" /> : <ChevronRight className="h-3 w-2" />}
        </span>
      </div>

      {open && (
        <div className="flex flex-col gap-5 px-(--card-inset,0px) pb-6 pt-1">
          {Object.entries(itemFields).map(([fieldName, fieldSchema]) => (
            <FieldRenderer
              key={fieldName}
              name={`${name}-${fieldName}`}
              schema={fieldSchema}
              value={
                fieldSchema.setAll
                  ? optionOf(item, fieldName, fieldSchema)
                  : (item[fieldName] ?? '')
              }
              onChange={(val) => onChange(fieldName, val)}
              error={errors[fieldName]}
              itemErrors={nestedErrors(errors, fieldName)}
              siblings={item}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * ArrayField — a repeating list of items (schema type "list").
 *
 * Each item is an object whose shape is defined by schema.of.fields. Items are
 * rows split by lines, not cards, so a list inside a block isn't a box in a
 * box. One is open at a time. In a BlockCard the lines run edge to edge
 * (`--card-inset` is the card's side padding).
 *
 * Schema shape:
 *   { type: 'list', label, minItems, maxItems,
 *     of: { type: 'object', fields: { heading: {...}, body: {...} } } }
 *
 * The limits show beside the label (Field), and how many items there are below the
 * list. Without a maximum there is nothing to count.
 *
 * An enum in the items with `setAll: true` and a default can also be set for
 * all items at once, above the list. Closed rows then show each item's option.
 *
 * @param {string}   name      - Field key
 * @param {Object}   schema    - Field schema (type 'list', with `of`)
 * @param {Array}    value     - Current array of item objects
 * @param {Function} onChange  - (newArray) => void
 * @param {string}   error     - Validation error message
 * @param {Object}   [itemErrors] - Messages inside the items ("1.heading")
 */
export function ArrayField(props) {
  const reference = referenceIn(props.schema.of?.fields || {});
  return reference ? <ListOfReferences {...props} reference={reference} /> : <List {...props} />;
}

/** A list whose items can be named by the entry they refer to. */
function ListOfReferences({ reference: [fieldName, { to }], ...props }) {
  const items = Array.isArray(props.value) ? props.value : [];
  const { labels } = useEntryLabels(to, items.map((item) => item[fieldName]).filter(Boolean));
  return <List {...props} entryLabels={labels} />;
}

const newId = () => Math.random().toString(36).slice(2);

function List({ name, schema, value = [], onChange, error, itemErrors = {}, entryLabels }) {
  const { minItems, maxItems } = schema;
  const itemFields = schema.of?.fields || {};
  const items = Array.isArray(value) ? value : [];
  const headings = usePageDocumentContext()?.headings; // by their current text

  // Items have no id of their own, so these follow them while the list is shown.
  const [ids, setIds] = useState(() => items.map(newId));
  if (ids.length !== items.length) setIds(items.map((_, i) => ids[i] ?? newId()));
  const [openId, setOpenId] = useState(null);
  const [lastAddedId, setLastAddedId] = useState(null); // the item that filled the list
  const rows = items.map((item, i) => ({ id: ids[i], item, index: i }));
  const titleOf = ({ item, index }) =>
    itemTitle(item, itemFields, index, entryLabels, headings);

  const setAllFields = Object.entries(itemFields).filter(([, fs]) => fs.setAll);
  const optionsOf = (fieldName) =>
    items.map((item) => optionOf(item, fieldName, itemFields[fieldName]));

  function updateItem(index, fieldName, fieldValue) {
    const next = items.map((item, i) =>
      i === index ? withValue(itemFields, item, fieldName, fieldValue) : item,
    );
    onChange(next);
  }

  function addItem() {
    if (maxItems && items.length >= maxItems) return;
    // Only sub-fields with a default: '' isn't a valid number, toggle or list
    const blank = {};
    for (const [fieldName, fieldSchema] of Object.entries(itemFields)) {
      if (fieldSchema.default !== undefined) blank[fieldName] = fieldSchema.default;
    }
    // Items that all look the same stay that way.
    for (const [fieldName] of setAllFields) {
      const options = new Set(optionsOf(fieldName));
      if (options.size === 1) [blank[fieldName]] = options;
    }
    onChange([...items, blank]);
    const id = newId();
    setIds([...ids, id]);
    setOpenId(id);
    // The button that had the focus is gone then.
    if (items.length + 1 === maxItems) setLastAddedId(id);
  }

  function removeItem(index) {
    if (minItems && items.length <= minItems) return;
    onChange(items.filter((_, i) => i !== index));
    setIds(ids.filter((_, i) => i !== index));
  }

  function reorder(moved) {
    onChange(moved.map(({ item }) => item));
    setIds(moved.map(({ id }) => id));
  }

  const canAdd = !maxItems || items.length < maxItems;
  const canRemove = !minItems || items.length > minItems;

  return (
    <Field schema={schema} name={name} error={error}>
      {items.length > 1 &&
        setAllFields.map(([fieldName, fieldSchema]) => (
          <div key={fieldName} className="pt-1 pb-3">
            <SetAllField
              name={`${name}-all-${fieldName}`}
              schema={fieldSchema}
              itemsLabel={schema.label || name}
              values={optionsOf(fieldName)}
              onChange={(option) =>
                onChange(items.map((item) => ({ ...item, [fieldName]: option })))
              }
            />
          </div>
        ))}

      {items.length > 0 && (
        <SortableList items={rows} onReorder={reorder} labelOf={titleOf}>
          {(rowProps) => (
            // Not a <ul>: in the page document, .richtext-body would style it as content.
            <div role="list" className="mx-[calc(var(--card-inset,0px)*-1)] border-y border-line">
              {rows.map((row, index) => (
                <ItemRow
                  key={row.id}
                  id={row.id}
                  {...rowProps(index)}
                  movable={rows.length > 1}
                  name={`${name}-${row.id}`}
                  title={titleOf(row)}
                  note={setAllFields
                    .map(([fieldName, fs]) => {
                      const option = optionOf(row.item, fieldName, fs);
                      return fs.labels?.[option] || option;
                    })
                    .join(', ')}
                  item={row.item}
                  itemFields={itemFields}
                  errors={nestedErrors(itemErrors, index)}
                  open={row.id === openId}
                  onToggle={() => setOpenId(row.id === openId ? null : row.id)}
                  onChange={(fieldName, val) => updateItem(index, fieldName, val)}
                  onRemove={canRemove ? () => removeItem(index) : undefined}
                  keepReason={canRemove ? undefined : `At least ${minItems}`}
                  focusOnMount={row.id === lastAddedId}
                />
              ))}
            </div>
          )}
        </SortableList>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-4">
        {canAdd ? (
          <AddButton onClick={addItem}>Add item</AddButton>
        ) : (
          <p className="py-1 text-ink-muted">
            {minItems === maxItems ? 'This list always has the same length' : 'Remove an item to add another'}
          </p>
        )}
        {maxItems && (
          <p role="status" className="text-xs text-ink-muted tabular-nums">
            {items.length} of {maxItems}
          </p>
        )}
      </div>
    </Field>
  );
}
