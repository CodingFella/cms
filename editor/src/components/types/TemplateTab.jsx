// editor/src/components/types/TemplateTab.jsx

import { useRef } from 'react';
import { snippetFor, templateUses } from '@/utils/typeStarter';
import { templateOf } from '@/utils/typeDraft';
import CodeEditor from './CodeEditor';

/**
 * TemplateTab - the type's HTML, with code to insert for each field.
 *
 * @param {Object}   draft
 * @param {Function} update   - From useTypeEditor
 * @param {boolean}  disabled
 * @param {string}   [error]
 * @param {boolean}  [stacked] - The fields go below, because a preview is open
 */
export default function TemplateTab({ draft, update, disabled, error, stacked }) {
  const editorRef = useRef(null);
  const template = templateOf(draft);
  const fields = draft.fields.filter((field) => field.key);
  const missing = fields.filter((field) => !templateUses(template, field.key));

  function insert(field) {
    const el = editorRef.current;
    el.setRangeText(snippetFor(field), el.selectionStart, el.selectionEnd, 'end');
    el.focus();
    update({ template: el.value });
  }

  return (
    <div className={`flex flex-1 flex-col ${stacked ? '' : 'xl:flex-row'}`}>
      <div className={`min-w-0 px-(--gutter) py-7.5 ${stacked ? '' : 'flex-1 xl:pr-7.5'}`}>
        <CodeEditor
          ref={editorRef}
          file="template.hbs"
          hint={
            draft.isNew && draft.template === null
              ? 'Written from your fields until you edit it.'
              : 'The HTML visitors get. Checked for mistakes when you save.'
          }
          value={template}
          onChange={(value) => update({ template: value })}
          disabled={disabled}
          error={error}
        />
      </div>
      <aside
        aria-label="Fields"
        className={`shrink-0 border-t border-line px-(--gutter) py-7.5 ${
          stacked ? '' : 'xl:w-85 xl:border-l xl:border-t-0 xl:pl-7.5'
        }`}
      >
        <h2 className="mb-1.5">Insert a field</h2>
        <ul>
          {fields.map((field) => (
            <li key={field.id} className="border-line not-first:border-t">
              <button
                type="button"
                disabled={disabled}
                onClick={() => insert(field)}
                className="group flex w-full flex-col py-2 text-left"
              >
                <span className="flex gap-2">
                  <span className="font-semibold">{field.def.label || field.key}</span>
                  {missing.includes(field) && (
                    <span className="text-warning">Not in the template</span>
                  )}
                </span>
                <code className="max-w-full truncate text-xs text-ink-muted group-enabled:group-hover:underline">
                  {snippetFor(field).replace(/\s+/g, ' ')}
                </code>
              </button>
            </li>
          ))}
        </ul>
        {missing.length > 0 && !draft.isNew && (
          <p className="mt-3 text-xs text-ink-muted">
            A field missing here may still be used by driver.js.
          </p>
        )}
      </aside>
    </div>
  );
}
