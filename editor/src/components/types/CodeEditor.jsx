// editor/src/components/types/CodeEditor.jsx

import { Field } from '@/components/fields/Field';
import { controlClass } from '@/components/fields/styles';

/**
 * CodeEditor - a plain text area for one of a content type's files. The hint and
 * error sit above it, since the area is taller than most screens.
 */
export default function CodeEditor({ file, hint, value, onChange, disabled, error, wrap, ref }) {
  const id = `file-${file}`;
  return (
    <Field schema={{ label: file }} htmlFor={id}>
      <p className="text-xs text-ink-muted">{hint}</p>
      {error && (
        <p role="alert" className="whitespace-pre-wrap font-mono text-xs text-danger-ink">
          {error}
        </p>
      )}
      <textarea
        id={id}
        ref={ref}
        value={value}
        rows={24}
        wrap={wrap ? 'soft' : 'off'}
        spellCheck={!!wrap}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={`${controlClass(error)} resize-y px-3.75 py-2.5 font-mono text-xs leading-5 outline-none disabled:bg-panel disabled:text-ink-muted`}
      />
    </Field>
  );
}
