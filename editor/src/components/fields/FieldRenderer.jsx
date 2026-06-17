// editor/src/components/fields/FieldRenderer.jsx

import { TextField } from './TextField';
import { HeadingField } from './HeadingField';
import { ReferenceField } from './ReferenceField';
import { TextArea } from './TextArea';
import { NumberField } from './NumberField';
import { BooleanField } from './BooleanField';
import { EnumField } from './EnumField';
import { DateField } from './DateField';
import { ArrayField } from './ArrayField';

/**
 * FieldRenderer — dispatches a field to the right control based on its schema type.
 *
 * @param {string}   name      - Field key
 * @param {Object}   schema    - Field schema (includes `type`)
 * @param {*}        value     - Current value
 * @param {Function} onChange  - (newValue) => void
 * @param {string}   error     - Validation error message
 */
export function FieldRenderer({ name, schema, value, onChange, error }) {
  const commonProps = { name, schema, value, onChange, error };

  switch (schema.type) {
    case 'text':
      return <TextField {...commonProps} />;

    case 'heading':
      return <HeadingField {...commonProps} />;

    case 'longText':
      return <TextArea {...commonProps} />;

    case 'richText':
      // V1: plain textarea. Full rich text editor (Tiptap) is Phase 5.
      return <TextArea {...commonProps} />;

    case 'number':
      return <NumberField {...commonProps} />;

    case 'boolean':
      return <BooleanField {...commonProps} />;

    case 'enum':
      return <EnumField {...commonProps} />;

    case 'date':
      return <DateField {...commonProps} />;

    case 'list':
      return <ArrayField {...commonProps} />;

    case 'reference':
      return <ReferenceField {...commonProps} />;

    default:
      // Fallback: render as text so unmapped types remain editable
      return <TextField {...commonProps} />;
  }
}