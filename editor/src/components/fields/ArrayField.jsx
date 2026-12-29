// editor/src/components/fields/ArrayField.jsx

import { useState } from 'react';
import { FieldRenderer } from './FieldRenderer';
import AddButton from '@/components/AddButton';
import { ChevronDown, ChevronRight, TrashIcon } from '@/components/icons';
import { nestedErrors } from '@/utils/fieldErrors';
import { Field } from './Field';

// Derive a row title from the item's first text-like sub-field, else "Item N".
function itemTitle(item, itemFields, index) {
  for (const [fieldName, fs] of Object.entries(itemFields)) {
    const val = item[fieldName];
    const text =
      fs.type === 'heading'
        ? typeof val === 'string'
          ? val
          : val?.text
        : ['text', 'longText'].includes(fs.type) && typeof val === 'string'
          ? val
          : null;
    if (text && text.trim()) return text;
  }
  return `Item ${index + 1}`;
}

/** One item: a row with its title, and its fields below while it is open. */
function ItemRow({ name, title, item, itemFields, errors, open, onToggle, onChange, onRemove }) {
  const [firstError] = Object.entries(errors);

  return (
    <div role="listitem" className="group/item border-line not-first:border-t">
      <div className="relative flex min-h-11 items-center gap-3 px-(--card-inset,0px) hover:bg-panel">
        {/* Stretched over the whole row, so all of it toggles. */}
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className={`min-w-0 flex-1 truncate text-left before:absolute before:inset-0 focus-visible:outline-none focus-visible:before:outline-2 focus-visible:before:-outline-offset-2 focus-visible:before:outline-ink ${
            open ? 'font-semibold' : 'font-medium'
          }`}
        >
          {title}
        </button>
        {firstError && !open && (
          <span className="max-w-1/2 shrink-0 truncate text-xs text-danger-ink">
            {itemFields[firstError[0]]?.label || firstError[0]}: {firstError[1]}
          </span>
        )}
        <div className="-mr-2 flex shrink-0 items-center text-ink-muted">
          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              aria-label={`Delete ${title}`}
              className={`relative flex size-7 items-center justify-center rounded-control hover:bg-danger/10 hover:text-danger-ink ${
                open
                  ? ''
                  : 'opacity-0 group-has-focus-visible/item:opacity-100 group-hover/item:opacity-100 pointer-coarse:opacity-100'
              }`}
            >
              <TrashIcon className="h-4 w-3.5" />
            </button>
          )}
          <span className="flex size-7 items-center justify-center" aria-hidden="true">
            {open ? <ChevronDown className="h-2 w-3" /> : <ChevronRight className="h-3 w-2" />}
          </span>
        </div>
      </div>

      {open && (
        <div className="flex flex-col gap-5 px-(--card-inset,0px) pb-6 pt-1">
          {Object.entries(itemFields).map(([fieldName, fieldSchema]) => (
            <FieldRenderer
              key={fieldName}
              name={`${name}-${fieldName}`}
              schema={fieldSchema}
              value={item[fieldName] ?? ''}
              onChange={(val) => onChange(fieldName, val)}
              error={errors[fieldName]}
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
 * @param {string}   name      - Field key
 * @param {Object}   schema    - Field schema (type 'list', with `of`)
 * @param {Array}    value     - Current array of item objects
 * @param {Function} onChange  - (newArray) => void
 * @param {string}   error     - Validation error message
 * @param {Object}   [itemErrors] - Messages inside the items ("1.heading")
 */
export function ArrayField({ name, schema, value = [], onChange, error, itemErrors = {} }) {
  const { minItems, maxItems } = schema;
  const itemFields = schema.of?.fields || {};
  const [openIndex, setOpenIndex] = useState(null);

  const items = Array.isArray(value) ? value : [];

  function updateItem(index, fieldName, fieldValue) {
    const next = items.map((item, i) =>
      i === index ? { ...item, [fieldName]: fieldValue } : item,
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
    onChange([...items, blank]);
    setOpenIndex(items.length);
  }

  function removeItem(index) {
    if (minItems && items.length <= minItems) return;
    onChange(items.filter((_, i) => i !== index));
    // Keep the same item open, now that those after the removed one moved up.
    if (openIndex === index) setOpenIndex(null);
    else if (openIndex > index) setOpenIndex(openIndex - 1);
  }

  const canAdd = !maxItems || items.length < maxItems;
  const canRemove = !minItems || items.length > minItems;

  return (
    <Field schema={schema} name={name} error={error}>
      {items.length > 0 && (
        // Not a <ul>: in the page document, .richtext-body would style it as content.
        <div role="list" className="mx-[calc(var(--card-inset,0px)*-1)] border-y border-line">
          {items.map((item, index) => (
            <ItemRow
              key={index}
              name={`${name}-${index}`}
              title={itemTitle(item, itemFields, index)}
              item={item}
              itemFields={itemFields}
              errors={nestedErrors(itemErrors, index)}
              open={index === openIndex}
              onToggle={() => setOpenIndex(index === openIndex ? null : index)}
              onChange={(fieldName, val) => updateItem(index, fieldName, val)}
              onRemove={canRemove ? () => removeItem(index) : undefined}
            />
          ))}
        </div>
      )}

      <AddButton onClick={addItem} disabled={!canAdd}>
        Add item
      </AddButton>
    </Field>
  );
}
