// editor/src/components/RecordFieldGrid.jsx

import { FieldRenderer } from '@/components/fields/FieldRenderer';
import { SectionField } from '@/components/fields/SectionField';
import { fieldError, nestedErrors } from '@/utils/fieldErrors';

/**
 * RecordFieldGrid - the controls for some fields of a story or person, with the narrow
 * ones side by side.
 *
 * @param {[string, Object][]} shown - Names and definitions of the fields
 * @param {Object}   fields   - Their values, by name
 * @param {Function} onChange - (name, value) => void
 * @param {Object}   errors   - Messages by field name or dotted path
 * @param {Object}   [pageMap] - The page tree, to choose the section from
 * @param {string}   [slug]   - The last part of its URL, if it has one
 * @param {boolean}  [disabled]
 * @param {ReactNode} [children] - Shown above them
 */
export function RecordFieldGrid({ shown, fields, onChange, errors, pageMap, slug, disabled, children }) {
  return (
    <fieldset disabled={disabled} inert={disabled} className="@container min-w-0">
      <div className="grid gap-5 @lg:grid-cols-2">
        {children && <div className="min-w-0 @lg:col-span-2">{children}</div>}
        {shown.map(([name, def]) => {
          const props = {
            name,
            schema: def,
            // A switch that was added later has no value yet in what was saved before.
            value: fields[name] ?? (def.type === 'boolean' ? !!def.default : ''),
            onChange: (value) => onChange(name, value),
            error: fieldError(errors, name),
          };
          return (
            <div key={name} className={`min-w-0 ${def.width === 'half' ? '' : '@lg:col-span-2'}`}>
              {name === 'parent' ? (
                <SectionField {...props} pageMap={pageMap} slug={slug} />
              ) : (
                <FieldRenderer {...props} itemErrors={nestedErrors(errors, name)} siblings={fields} />
              )}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
