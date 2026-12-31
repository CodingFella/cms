// editor/src/pages/TypeEditor.jsx

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '@/components/Button';
import { InfoIcon } from '@/components/icons';
import Breadcrumb from '@/components/nav/Breadcrumb';
import TypePreviewPanel from '@/components/preview/TypePreviewPanel';
import CodeEditor from '@/components/types/CodeEditor';
import FieldList from '@/components/types/FieldList';
import FormPreview from '@/components/types/FormPreview';
import ImpactDialog from '@/components/types/ImpactDialog';
import TemplateTab from '@/components/types/TemplateTab';
import TypeSettings from '@/components/types/TypeSettings';
import { titleInputClass } from '@/components/fields/styles';
import { useTypeEditor } from '@/hooks/useTypeEditor';
import { useTypeSample } from '@/hooks/useTypeSample';
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard';
import { guideOf, templateOf, toSchema, toTypeName } from '@/utils/typeDraft';

const TABS = { fields: 'Fields', template: 'Template', guide: 'AI guide', settings: 'Settings' };

/** The tab that shows the first problem a save found. */
function tabWithError(errors) {
  if (Object.keys(errors.fields).length > 0 || errors.form) return 'fields';
  if (errors.template) return 'template';
  if (errors.guide) return 'guide';
  if (errors.name || errors.description) return 'settings';
  return null;
}

/**
 * Where a new block could be used: every field that holds blocks. Named as
 * usageOf in server/src/types/writer.js does.
 */
function usageOptions(types) {
  return types.flatMap(({ name, schema }) => {
    const fields = Object.entries(schema.fields).filter(([, def]) => def.type === 'composition');
    return fields.map(([field, def]) => ({
      place: `${name}.${field}`,
      label: (fields.length > 1 && def.label) || schema.label || name,
    }));
  });
}

/**
 * TypeEditor - create or edit a content type. Fields sit beside a preview of
 * the form they make; the template, AI guide and settings have their own tabs.
 * Blocks also have a preview beside all of that, of what is in the form.
 *
 * @param {string}   [name]    - Type to edit; omit to create a block type
 * @param {Array}    types     - All content types
 * @param {boolean}  editable  - Whether types can be changed on this server
 * @param {Function} onChanged - Refresh the type list
 * @param {Object}   [preview] - From usePreviewPanel; omit for no preview
 */
export default function TypeEditor({ name, types, editable, onChanged, preview }) {
  const navigate = useNavigate();
  const [tab, setTab] = useState('fields');

  const editor = useTypeEditor(name);
  const { type, draft, update, dirty, saving, errors, foundErrors, saveError, impact } = editor;
  // Pages and layouts are more than one block, so there is nothing to show by itself.
  const isBlock = !name || type?.entryType === 'block';
  const sample = useTypeSample(draft?.fields, isBlock);
  const allowLeave = useUnsavedGuard(dirty && editable);

  async function finish(saving) {
    const saved = await saving;
    if (!saved) return;
    allowLeave();
    await onChanged?.();
    if (!name) navigate(`/types/${saved.name}`, { replace: true });
  }
  const save = () => finish(editor.save());

  // Show the problem a save just found, wherever it is.
  const [shownErrors, setShownErrors] = useState(foundErrors);
  if (foundErrors !== shownErrors) {
    setShownErrors(foundErrors);
    setTab(tabWithError(foundErrors) || tab);
  }

  const canSave = editable && dirty && !saving && !impact;
  useEffect(() => {
    function saveOnShortcut(event) {
      if (!(event.metaKey || event.ctrlKey) || event.key !== 's') return;
      event.preventDefault();
      if (canSave) save();
    }
    window.addEventListener('keydown', saveOnShortcut);
    return () => window.removeEventListener('keydown', saveOnShortcut);
  });

  if (!draft) {
    return (
      <div
        className={`flex flex-1 items-center justify-center ${editor.loadError ? 'text-danger-ink' : 'text-ink-muted'}`}
      >
        {editor.loadError || 'Loading...'}
      </div>
    );
  }

  const disabled = !editable;
  const usage = type ? type.usage : usageOptions(types);
  const previewOpen = isBlock && !!preview?.open;
  const unused = usage.length > 0 && draft.usedIn.length === 0;

  return (
    <div
      className={`flex min-h-0 flex-1 flex-col overflow-y-auto ${
        previewOpen ? '[--gutter:3.75rem] lg:[--gutter:2.75rem]' : '[--gutter:3.75rem]'
      }`}
    >
      <Breadcrumb
        items={[{ label: 'Content types', to: '/types' }, { label: draft.label || 'New block' }]}
      />
      <div className="shrink-0 border-b border-line px-(--gutter) pb-5 pt-1">
        <input
          value={draft.label}
          disabled={disabled}
          autoFocus={draft.isNew}
          placeholder="Name this block"
          aria-label="Title"
          onChange={(e) => {
            const label = e.target.value;
            update((prev) => ({
              label,
              name: prev.isNew && !prev.nameEdited ? toTypeName(label) : prev.name,
            }));
          }}
          className={titleInputClass}
        />
        {errors.label && <p className="text-xs text-danger-ink">{errors.label}</p>}
      </div>

      <div className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-5 border-b border-line bg-white px-(--gutter) whitespace-nowrap">
        <div role="tablist" className="flex gap-5 self-stretch">
          {Object.entries(TABS).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`-mb-px border-b-2 pt-0.5 ${
                tab === key
                  ? 'border-ink font-semibold'
                  : 'border-transparent text-ink-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex min-w-0 items-center gap-2.5">
          {saveError ? (
            <p role="alert" title={saveError} className="truncate text-danger-ink">
              {saveError}
            </p>
          ) : (
            dirty && editable && <p className="text-ink-muted">Unsaved changes</p>
          )}
          {isBlock && preview && (
            <Button
              variant="secondary"
              onClick={preview.toggle}
              aria-pressed={previewOpen}
              className={`max-lg:hidden ${previewOpen ? 'bg-panel-active' : ''}`}
            >
              Preview
            </Button>
          )}
          {editable ? (
            <Button onClick={save} disabled={!canSave} className="px-5">
              {saving ? 'Saving...' : draft.isNew ? 'Create' : 'Save'}
            </Button>
          ) : (
            <span className="text-ink-muted">Read-only</span>
          )}
        </div>
      </div>

      {disabled && (
        <Notice title="Content types can't be edited on this server.">
          Change them on your computer, then commit and deploy.
          <Link
            to="/docs/content-types"
            aria-label="How to edit content types"
            title="How to edit content types"
            className="ml-1.5 inline-block align-[-3px] text-ink-muted hover:text-ink"
          >
            <InfoIcon className="size-4" />
          </Link>
        </Notice>
      )}
      {!disabled && unused && (
        <Notice title="Not used anywhere.">
          Editors can&apos;t add this block until you{' '}
          {tab === 'settings' ? (
            'turn on at least one place below.'
          ) : (
            <button type="button" onClick={() => setTab('settings')} className="underline">
              choose where it is used
            </button>
          )}
        </Notice>
      )}

      {/* Must not shrink, or the sticky preview runs out of room to stick in. */}
      <div className="flex flex-[1_0_auto] items-start">
        <div className="flex min-w-0 flex-1 flex-col self-stretch">
          {tab === 'fields' && (
            <div className={`flex flex-[1_0_auto] flex-col ${previewOpen ? '' : 'xl:flex-row'}`}>
              <div
                className={`min-w-0 px-(--gutter) py-7.5 ${previewOpen ? '' : 'flex-1 xl:pr-7.5'}`}
              >
                {errors.form && (
                  <p role="alert" className="mb-3 text-danger-ink">
                    {errors.form}
                  </p>
                )}
                <FieldList
                  fields={draft.fields}
                  onChange={(fields) => update({ fields })}
                  lockedKeys={type?.lockedFields}
                  disabled={disabled}
                  errors={errors.fields}
                />
              </div>
              <div
                className={`shrink-0 border-t border-line px-(--gutter) py-7.5 ${
                  previewOpen ? '' : 'xl:w-115 xl:border-l xl:border-t-0 xl:pl-7.5'
                }`}
              >
                {/* Stays in view beside a long list of fields; below the action bar.
                    The padding keeps focus rings from being clipped. */}
                <div
                  className={
                    previewOpen
                      ? ''
                      : 'xl:sticky xl:top-20 xl:-m-1 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto xl:p-1'
                  }
                >
                  <FormPreview fields={draft.fields} sample={sample} canReset={isBlock} />
                </div>
              </div>
            </div>
          )}
          {tab === 'template' && (
            <TemplateTab
              draft={draft}
              update={update}
              disabled={disabled}
              error={errors.template}
              stacked={previewOpen}
            />
          )}
          {tab === 'guide' && (
            <div className="px-(--gutter) py-7.5">
              <CodeEditor
                wrap
                file="AGENTS.md"
                hint="Tells AI how to write content for this type."
                value={guideOf(draft)}
                onChange={(guide) => update({ guide })}
                disabled={disabled}
                error={errors.guide}
              />
            </div>
          )}
          {tab === 'settings' && (
            <div className="px-(--gutter) py-7.5">
              <TypeSettings
                draft={draft}
                update={update}
                usage={usage}
                disabled={disabled}
                errors={errors}
              />
            </div>
          )}
        </div>
        {previewOpen && (
          <TypePreviewPanel type={type} draft={draft} fields={sample.blockFields} panel={preview} />
        )}
      </div>

      {impact && (
        <ImpactDialog
          changes={impact}
          saved={type.schema}
          next={toSchema(draft)}
          template={templateOf(draft)}
          label={type.schema.label || type.name}
          onConfirm={() => finish(editor.confirmImpact())}
          onCancel={editor.cancelImpact}
        />
      )}
    </div>
  );
}

function Notice({ title, children }) {
  return (
    <div className="shrink-0 border-b border-line px-(--gutter) py-5">
      <p className="rounded-control border border-l-3 border-line-strong border-l-warning px-3.5 py-2.5">
        <span className="font-semibold">{title}</span> {children}
      </p>
    </div>
  );
}
