// editor/src/components/types/FieldSettings.jsx

import AddButton from '@/components/AddButton';
import { BooleanField } from '@/components/fields/BooleanField';
import { Field } from '@/components/fields/Field';
import { NumberField } from '@/components/fields/NumberField';
import { SelectInput } from '@/components/fields/SelectInput';
import { inputClass } from '@/components/fields/styles';
import { useContentTypes } from '@/hooks/useContentTypes';
import { useTaxonomies } from '@/hooks/useTaxonomies';
import { TrashIcon } from '@/components/icons';
import { canBeInContent } from '../../../../server/src/content.js';
import FieldList from './FieldList';
import { FORMATTING } from './fieldTypes';

// The two limits of each type that has them: [key, label].
const LIMITS = {
  text: [['minLength', 'Minimum length'], ['maxLength', 'Maximum length']],
  longText: [['minLength', 'Minimum length'], ['maxLength', 'Maximum length']],
  heading: [['minLength', 'Minimum length'], ['maxLength', 'Maximum length']],
  number: [['min', 'Minimum'], ['max', 'Maximum']],
  list: [['minItems', 'Minimum items'], ['maxItems', 'Maximum items']],
  terms: [['maxItems', 'Maximum terms']],
};
const LEVELS = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];

const toggled = (list, items, on) =>
  on ? [...list, ...items.filter((x) => !list.includes(x))] : list.filter((x) => !items.includes(x));

function Options({ values, onChange }) {
  return (
    <Field schema={{ label: 'Options' }} name="options">
      <div className="flex flex-col gap-2">
        {values.map((value, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              value={value}
              aria-label={`Option ${i + 1}`}
              placeholder={`Option ${i + 1}`}
              onChange={(e) => onChange(values.map((v, j) => (j === i ? e.target.value : v)))}
              className={inputClass()}
            />
            {values.length > 1 && (
              <button
                type="button"
                aria-label={`Remove option ${i + 1}`}
                onClick={() => onChange(values.filter((_, j) => j !== i))}
                className="flex size-7 shrink-0 items-center justify-center rounded-control text-ink-muted hover:bg-danger/10 hover:text-danger-ink disabled:hidden"
              >
                <TrashIcon className="h-4 w-3.5" />
              </button>
            )}
          </div>
        ))}
        <AddButton onClick={() => onChange([...values, ''])}>Add option</AddButton>
      </div>
    </Field>
  );
}

/** Names of the types that pages take as blocks: no text section, nor parts of layouts. */
function blocksOfPages(types) {
  const lists = types
    .filter(({ schema }) => schema.entryType === 'page')
    .flatMap(({ schema }) => Object.values(schema.fields))
    .filter(({ type }) => type === 'composition');
  const texts = lists.map(({ textType }) => textType);
  return lists.flatMap(({ allowedTypes = [] }) => allowedTypes).filter((name) => !texts.includes(name));
}

/** Which blocks a content field takes. */
function AllowedBlocks({ id, value, onChange }) {
  const { types } = useContentTypes();
  const offered = [...blocksOfPages(types), ...value];
  return (
    <Field schema={{ label: 'Allowed blocks' }}>
      <div className="grid gap-2.5 pt-1 sm:grid-cols-3">
        {types
          .filter(({ name, schema }) => offered.includes(name) && canBeInContent(schema))
          .map(({ name, schema }) => (
            <BooleanField
              key={name}
              name={`${id}-${name}`}
              schema={{ label: schema.label || name }}
              value={value.includes(name)}
              onChange={(on) => onChange(toggled(value, [name], on))}
            />
          ))}
      </div>
    </Field>
  );
}

function TaxonomySelect({ id, value, disabled, onChange }) {
  const taxonomies = useTaxonomies();
  return (
    <Field
      schema={{ label: 'Taxonomy', description: disabled && 'Fixed, because saved content uses it.' }}
      htmlFor={id}
    >
      <SelectInput id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        {taxonomies.map(({ name, label }) => (
          <option key={name} value={name}>
            {label}
          </option>
        ))}
      </SelectInput>
    </Field>
  );
}

/**
 * FieldSettings - everything about one field of a content type.
 *
 * @param {Object}   field     - Draft field (see utils/typeDraft)
 * @param {Function} onChange  - (changes) => void, merged into the field
 * @param {boolean}  [locked]  - Built in: only its wording and limits can change
 * @param {boolean}  [disabled]
 * @param {Object}   errors    - Messages by field id, for fields inside a list
 */
export default function FieldSettings({ field, onChange, locked, disabled, errors }) {
  const { id, key, saved, def, items } = field;
  const inputId = `setting-${id}`;

  // Settings that are cleared leave the schema instead of being stored empty.
  function set(changes) {
    const next = { ...def, ...changes };
    for (const name of Object.keys(changes)) {
      if (next[name] === '' || next[name] === undefined || next[name] === false) delete next[name];
    }
    onChange({ def: next });
  }

  return (
    <div className="flex flex-col gap-5">
      <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            schema={{ label: 'Label', description: 'What editors see above the field.' }}
            htmlFor={`${inputId}-label`}
          >
            <input
              id={`${inputId}-label`}
              value={def.label || ''}
              autoFocus={!saved && !def.label}
              onChange={(e) => onChange({ def: { ...def, label: e.target.value } })}
              className={inputClass()}
            />
          </Field>
          <Field
            schema={{
              label: 'Key',
              description: saved
                ? 'Fixed, because saved content uses it.'
                : 'Used in the template. Fixed once saved.',
            }}
            htmlFor={`${inputId}-key`}
          >
            <input
              id={`${inputId}-key`}
              value={key}
              disabled={saved}
              spellCheck={false}
              onChange={(e) => onChange({ key: e.target.value, keyEdited: true })}
              className={inputClass()}
            />
          </Field>
        </div>

        <Field schema={{ label: 'Help text' }} htmlFor={`${inputId}-help`}>
          <input
            id={`${inputId}-help`}
            value={def.description || ''}
            placeholder="Optional"
            onChange={(e) => set({ description: e.target.value })}
            className={inputClass()}
          />
        </Field>

        {LIMITS[def.type] && (
          <div className="grid gap-5 sm:grid-cols-2">
            {LIMITS[def.type].map(([limit, label]) => (
              <NumberField
                key={limit}
                name={`${inputId}-${limit}`}
                schema={{ label }}
                value={def[limit] ?? ''}
                onChange={(value) => set({ [limit]: value })}
              />
            ))}
          </div>
        )}

        {def.type === 'list' && (
          <Field
            schema={{ label: 'Name of one item', description: 'For the button below the list, such as "Add photo".' }}
            htmlFor={`${inputId}-item`}
          >
            <input
              id={`${inputId}-item`}
              value={def.itemLabel || ''}
              placeholder="item"
              onChange={(e) => set({ itemLabel: e.target.value })}
              className={inputClass()}
            />
          </Field>
        )}

        {def.type === 'enum' && (
          <Options
            values={def.values || ['']}
            onChange={(values) =>
              set({ values, default: values.includes(def.default) ? def.default : undefined })
            }
          />
        )}

        {def.type === 'choices' && (
          <Options
            values={def.values || ['']}
            onChange={(values) => set({ values, default: def.default?.filter((v) => values.includes(v)) })}
          />
        )}

        {['richText', 'content'].includes(def.type) && (
          <Field schema={{ label: 'Allowed formatting' }}>
            <div className="grid gap-2.5 pt-1 sm:grid-cols-3">
              {FORMATTING.map(({ name, tags }) => (
                <BooleanField
                  key={name}
                  name={`${inputId}-${name}`}
                  schema={{ label: name }}
                  value={tags.some((tag) => def.allowedTags?.includes(tag))}
                  onChange={(on) => set({ allowedTags: toggled(def.allowedTags || ['p'], tags, on) })}
                />
              ))}
              <BooleanField
                name={`${inputId}-lead`}
                schema={{ label: 'Lead text' }}
                value={!!def.textStyles?.includes('lead')}
                onChange={(on) => set({ textStyles: on ? ['lead'] : undefined })}
              />
            </div>
          </Field>
        )}

        {def.type === 'content' && (
          <AllowedBlocks
            id={inputId}
            value={def.allowedTypes || []}
            onChange={(allowedTypes) => set({ allowedTypes })}
          />
        )}

        {def.type === 'heading' && (
          <Field schema={{ label: 'Allowed levels' }}>
            <div className="flex flex-wrap gap-5 pt-1">
              {LEVELS.map((level) => (
                <div key={level}>
                  <BooleanField
                    name={`${inputId}-${level}`}
                    schema={{ label: level.toUpperCase() }}
                    value={!!def.levels?.includes(level)}
                    onChange={(on) =>
                      set({ levels: LEVELS.filter((l) => toggled(def.levels || [], [level], on).includes(l)) })
                    }
                  />
                </div>
              ))}
            </div>
          </Field>
        )}

        {def.type === 'reference' && !locked && (
          <Field schema={{ label: 'Links to' }} htmlFor={`${inputId}-to`}>
            <SelectInput
              id={`${inputId}-to`}
              value={def.to}
              onChange={(e) => set({ to: e.target.value })}
            >
              <option value="page">Pages</option>
              <option value="layout">Layouts</option>
            </SelectInput>
          </Field>
        )}

        {def.type === 'terms' && !locked && (
          <TaxonomySelect
            id={`${inputId}-taxonomy`}
            value={def.taxonomy}
            disabled={saved}
            onChange={(taxonomy) => set({ taxonomy })}
          />
        )}

        {def.type === 'composition' ? (
          <p className="text-ink-muted">
            Holds blocks. To choose which ones, open a block and change where it is used.
          </p>
        ) : (
          <BooleanField
            name={`${inputId}-required`}
            schema={{
              label: 'Required',
              description: locked ? 'Set by the system.' : "Editors can't save without it.",
            }}
            value={!!def.required}
            disabled={locked}
            onChange={(required) => set({ required })}
          />
        )}
      </fieldset>

      {/* Outside the fieldset, so its rows still open when read-only. */}
      {items && (
        <Field schema={{ label: 'Fields in each item' }}>
          <FieldList
            nested
            fields={items}
            onChange={(next) => onChange({ items: next })}
            disabled={disabled}
            errors={errors}
          />
        </Field>
      )}
    </div>
  );
}
