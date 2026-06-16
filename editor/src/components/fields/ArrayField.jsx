// editor/src/components/fields/ArrayField.jsx

import { FieldRenderer } from './FieldRenderer';
import { TrashIcon } from '@/components/icons';

/**
 * ArrayField — a repeating list of items (schema type "list").
 *
 * Each item is an object whose shape is defined by schema.of.fields.
 * Supports add, remove, and reorder (move up/down).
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
 */
export function ArrayField({ name, schema, value = [], onChange, error }) {
  const { label, description, minItems, maxItems } = schema;
  const itemFields = schema.of?.fields || {};

  const items = Array.isArray(value) ? value : [];

  function updateItem(index, fieldName, fieldValue) {
    const next = items.map((item, i) =>
      i === index ? { ...item, [fieldName]: fieldValue } : item,
    );
    onChange(next);
  }

  function addItem() {
    if (maxItems && items.length >= maxItems) return;
    // New empty item with default values from each sub-field
    const blank = {};
    for (const [fieldName, fieldSchema] of Object.entries(itemFields)) {
      blank[fieldName] = fieldSchema.default ?? '';
    }
    onChange([...items, blank]);
  }

  function removeItem(index) {
    if (minItems && items.length <= minItems) return;
    onChange(items.filter((_, i) => i !== index));
  }

  function moveItem(index, direction) {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  const canAdd = !maxItems || items.length < maxItems;
  const canRemove = !minItems || items.length > minItems;

  return (
    <div className="flex flex-col gap-2 w-full">
      <label className="text-sm font-medium leading-[1.4]">
        {label || name}
      </label>
      {description && <p className="text-xs text-gray-500">{description}</p>}

      <div className="flex flex-col gap-3">
        {items.map((item, index) => (
          <div
            key={index}
            className="border border-gray-300 rounded p-3 flex flex-col gap-3"
          >
            {/* Item header: index + reorder/remove controls */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-gray-500">
                Item {index + 1}
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => moveItem(index, -1)}
                  disabled={index === 0}
                  className="px-2 py-0.5 text-xs rounded hover:bg-gray-100 disabled:opacity-30 cursor-pointer"
                  aria-label="Move up"
                >
                  ↑
                </button>
                <button
                  onClick={() => moveItem(index, 1)}
                  disabled={index === items.length - 1}
                  className="px-2 py-0.5 text-xs rounded hover:bg-gray-100 disabled:opacity-30 cursor-pointer"
                  aria-label="Move down"
                >
                  ↓
                </button>
                {canRemove && (
                  <button
                    onClick={() => removeItem(index)}
                    className="group w-7 h-7 rounded-full hover:bg-brand-red/10 cursor-pointer flex items-center justify-center"
                    aria-label="Remove item"
                  >
                    <TrashIcon className="w-3.5 h-3.5 group-hover:text-brand-red" />
                  </button>
                )}
              </div>
            </div>

            {/* Sub-fields for this item */}
            <div className="flex flex-col gap-4">
              {Object.entries(itemFields).map(([fieldName, fieldSchema]) => (
                <FieldRenderer
                  key={fieldName}
                  name={`${name}-${index}-${fieldName}`}
                  schema={fieldSchema}
                  value={item[fieldName] ?? ''}
                  onChange={(val) => updateItem(index, fieldName, val)}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Add button */}
      <button
        onClick={addItem}
        disabled={!canAdd}
        className="self-start px-3 py-1.5 text-sm font-medium rounded border border-gray-400 text-gray-600 hover:bg-gray-100 cursor-pointer disabled:opacity-40"
      >
        + Add item
      </button>

      {error && <p className="text-xs text-brand-red">{error}</p>}
    </div>
  );
}