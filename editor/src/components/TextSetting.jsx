// editor/src/components/TextSetting.jsx

import { useState } from 'react';
import { TextField } from '@/components/fields/TextField';

/**
 * TextSetting - a text in "Page settings". Saves like the page's title: on Enter, or
 * when leaving the field.
 *
 * @param {string}   name
 * @param {Object}   schema     - See TextField
 * @param {string}   [value]    - The saved text
 * @param {Function} [onChange] - (text) => void; omit for roles that can't edit
 */
export default function TextSetting({ name, schema, value: saved = '', onChange }) {
  const [text, setText] = useState(saved);
  if (!onChange) return null;

  function commit() {
    if (text.trim() !== saved) onChange(text.trim());
  }

  return (
    <div onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && commit()}>
      <TextField name={name} schema={schema} value={text} onChange={setText} />
    </div>
  );
}
