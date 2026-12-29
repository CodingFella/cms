// editor/src/components/types/FieldList.jsx

import { useState } from 'react';
import { DragDropProvider, DragOverlay } from '@dnd-kit/react';
import { useSortable } from '@dnd-kit/react/sortable';
import DropLine from '@/components/DropLine';
import { ChevronDown, ChevronRight, DragHandle } from '@/components/icons';
import { pinnedPlugins, useSortableList } from '@/hooks/useSortableList';
import { newField, toFieldKey } from '@/utils/typeDraft';
import FieldSettings from './FieldSettings';
import FieldTypeMenu from './FieldTypeMenu';
import { NEW_FIELD, typeName } from './fieldTypes';

const labelOf = (field) => field.def.label || field.key || 'Untitled field';

function FieldRow({
  field,
  index,
  open,
  onToggle,
  onChange,
  onRemove,
  locked,
  disabled,
  errors,
  dragActive,
  dropEdge,
}) {
  const { ref, handleRef, isDragging } = useSortable({
    id: field.id,
    index,
    disabled,
    plugins: pinnedPlugins,
  });
  const error = errors[field.id];
  const showSettings = open && !dragActive;
  const label = labelOf(field);

  return (
    // Without a handle, dnd-kit would announce the whole row as a draggable button.
    <li ref={disabled ? undefined : ref} className={`relative border-line not-first:border-t ${isDragging ? 'opacity-50' : ''}`}>
      <DropLine edge={dropEdge} flush />
      <div className={`flex min-h-11 items-center gap-3 px-4 ${showSettings ? 'bg-panel' : 'hover:bg-panel'}`}>
        {!disabled && (
          <button
            type="button"
            ref={handleRef}
            aria-label={`Drag to reorder ${label}`}
            className="-m-2 shrink-0 cursor-grab! touch-none p-2 text-ink-muted hover:text-ink"
          >
            <DragHandle className="h-3 w-2" />
          </button>
        )}
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-3 self-stretch text-left"
        >
          <span className={`w-32 shrink-0 truncate font-semibold ${field.def.label || field.key ? '' : 'text-ink-muted'}`}>
            {label}
          </span>
          <span className="w-20 shrink-0 text-ink-muted">{typeName(field.def.type)}</span>
          <code className="min-w-0 flex-1 truncate text-xs text-ink-muted">{field.key}</code>
          <span className="flex shrink-0 gap-3 text-xs text-ink-muted">
            {field.def.required && <span>Required</span>}
            {locked && <span>Built in</span>}
            {!field.saved && <span>New</span>}
          </span>
          <span className="flex w-3 shrink-0 justify-center text-ink-muted">
            {open ? <ChevronDown className="h-1.5 w-2.5" /> : <ChevronRight className="h-2.5 w-1.5" />}
          </span>
        </button>
      </div>
      {error && (
        <p role="alert" className={`px-4 text-xs text-danger-ink ${showSettings ? 'pt-3' : 'pb-3'}`}>
          {error}
        </p>
      )}
      {showSettings && (
        <div className="flex flex-col gap-5 border-t border-line p-5">
          <FieldSettings
            field={field}
            onChange={onChange}
            locked={locked}
            disabled={disabled}
            errors={errors}
          />
          {!locked && !disabled && (
            <button
              type="button"
              onClick={onRemove}
              className="self-start text-danger-ink hover:underline"
            >
              Remove field
            </button>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * FieldList - a content type's fields: open one to change it, drag to reorder.
 * Also used inside a list field, for the fields of each item.
 *
 * @param {Array}    fields       - Draft fields (see utils/typeDraft)
 * @param {Function} onChange     - (fields) => void
 * @param {string[]} [lockedKeys] - Built-in fields, which can't be removed
 * @param {boolean}  [nested]     - These are the fields of a list's items
 * @param {boolean}  [disabled]
 * @param {Object}   errors       - Messages by field id
 */
export default function FieldList({
  fields,
  onChange,
  lockedKeys = [],
  nested = false,
  disabled = false,
  errors,
}) {
  const [openIds, setOpenIds] = useState([]);
  const { activeItem, dropEdge, providerProps } = useSortableList(fields, onChange);

  function changeField(id, changes) {
    onChange(
      fields.map((field) => {
        if (field.id !== id) return field;
        const next = { ...field, ...changes };
        if (!next.saved && !next.keyEdited) {
          const taken = fields.filter((f) => f.id !== id).map((f) => f.key);
          next.key = toFieldKey(next.def.label, taken);
        }
        return next;
      }),
    );
  }

  function addField(type) {
    const field = newField(type, NEW_FIELD[type]);
    onChange([...fields, field]);
    setOpenIds([field.id]);
  }

  return (
    <div>
      {fields.length === 0 ? (
        <div className={`rounded border border-dashed border-line-strong text-center text-ink-muted ${nested ? 'p-5' : 'p-10'}`}>
          <p className="font-semibold text-ink">No fields yet</p>
          <p>
            {nested
              ? 'Add what each item is made of.'
              : 'Fields are what editors fill in when they use this block.'}
          </p>
        </div>
      ) : (
        <DragDropProvider {...providerProps}>
          <ul className="rounded border border-line-strong">
            {fields.map((field, index) => (
              <FieldRow
                key={field.id}
                field={field}
                index={index}
                open={openIds.includes(field.id)}
                onToggle={() =>
                  setOpenIds((ids) =>
                    ids.includes(field.id) ? ids.filter((id) => id !== field.id) : [...ids, field.id],
                  )
                }
                onChange={(changes) => changeField(field.id, changes)}
                onRemove={() => onChange(fields.filter((f) => f.id !== field.id))}
                locked={field.saved && lockedKeys.includes(field.key)}
                disabled={disabled}
                errors={errors}
                dragActive={!!activeItem}
                dropEdge={dropEdge(index)}
              />
            ))}
          </ul>
          <DragOverlay style={{ height: 'auto', maxHeight: 'none' }} dropAnimation={null}>
            {activeItem && (
              <div className="flex h-11 items-center gap-3 rounded border border-line-strong bg-white px-4 shadow-lg">
                <DragHandle className="h-3 w-2 text-ink-muted" />
                <span className="font-semibold">{labelOf(activeItem)}</span>
              </div>
            )}
          </DragOverlay>
        </DragDropProvider>
      )}
      {!disabled && <FieldTypeMenu nested={nested} onPick={addField} />}
    </div>
  );
}
