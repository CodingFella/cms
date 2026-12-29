// editor/src/components/types/TypeSettings.jsx

import { BooleanField } from '@/components/fields/BooleanField';
import { Field } from '@/components/fields/Field';
import { SelectInput } from '@/components/fields/SelectInput';
import { TextArea } from '@/components/fields/TextArea';
import { inputClass } from '@/components/fields/styles';
import { titleOptions, titlePathOf } from '@/utils/typeDraft';

/**
 * TypeSettings - a content type's name, description and where it can be used.
 *
 * @param {Object}   draft
 * @param {Function} update   - From useTypeEditor
 * @param {{ place: string, label: string, locked?: boolean }[]} usage - Places
 *   a block could be allowed; empty for pages and layouts
 * @param {boolean}  disabled
 * @param {Object}   errors
 */
export default function TypeSettings({ draft, update, usage, disabled, errors }) {
  const titles = titleOptions(draft);

  return (
    <fieldset disabled={disabled} className="flex max-w-130 min-w-0 flex-col gap-5">
      <Field
        schema={{
          label: 'Name',
          description: `Folder name in content-types/. ${draft.isNew ? 'Fixed once saved.' : 'Fixed.'}`,
        }}
        htmlFor="type-name"
        error={errors.name}
      >
        <input
          id="type-name"
          value={draft.name}
          disabled={!draft.isNew}
          placeholder="Made from the title"
          spellCheck={false}
          onChange={(e) => update({ name: e.target.value, nameEdited: true })}
          className={inputClass(errors.name)}
        />
      </Field>

      <TextArea
        name="type-description"
        schema={{ label: 'Description', description: 'Shown when picking a block.' }}
        value={draft.description}
        onChange={(description) => update({ description })}
        error={errors.description}
      />

      {titles.length > 0 && (
        <Field
          schema={{ label: 'Title in the editor', description: 'The field that names each entry.' }}
          htmlFor="type-title"
        >
          <SelectInput
            id="type-title"
            value={titlePathOf(draft)}
            onChange={(e) => update({ titlePath: e.target.value })}
          >
            {titles.map(({ path, label }) => (
              <option key={path} value={path}>
                {label}
              </option>
            ))}
          </SelectInput>
        </Field>
      )}

      {usage.length > 0 && (
        <Field schema={{ label: 'Used in', description: 'Where editors can add this block.' }}>
          <div className="flex flex-col gap-2.5 pt-1">
            {usage.map(({ place, label, locked }) => (
              <BooleanField
                key={place}
                name={`used-in-${place}`}
                schema={{
                  label,
                  description: locked ? 'Always on: text on a page is stored as this type.' : undefined,
                }}
                value={draft.usedIn.includes(place)}
                disabled={locked}
                onChange={(on) =>
                  update({
                    usedIn: on ? [...draft.usedIn, place] : draft.usedIn.filter((p) => p !== place),
                  })
                }
              />
            ))}
          </div>
        </Field>
      )}
    </fieldset>
  );
}
