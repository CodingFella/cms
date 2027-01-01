// editor/src/components/fields/FieldRenderer.jsx

import { TextField } from './TextField';
import { HeadingField } from './HeadingField';
import { ReferenceField, ReferenceListField } from './ReferenceField';
import { TextArea } from './TextArea';
import { RichTextField } from './RichTextField';
import { ContentField } from './ContentField';
import { NumberField } from './NumberField';
import { BooleanField } from './BooleanField';
import { EnumField } from './EnumField';
import { ChoicesField } from './ChoicesField';
import { DateField } from './DateField';
import { ImageField } from './ImageField';
import { TableField } from './TableField';
import { TermsField } from './TermsField';
import { UrlField } from './UrlField';
import { ArrayField } from './ArrayField';

/**
 * FieldRenderer — dispatches a field to the right control based on its schema type.
 *
 * @param {string}   name      - Field key
 * @param {Object}   schema    - Field schema (includes `type`)
 * @param {*}        value     - Current value
 * @param {Function} onChange  - (newValue) => void
 * @param {string}   error     - Validation error message
 * @param {Object}   [itemErrors] - For a list or content: see ArrayField, ContentField
 * @param {Object}   [siblings] - Values of the item or block that it is a field of
 */
export function FieldRenderer({ name, schema, value, onChange, error, itemErrors, siblings }) {
  const commonProps = { name, schema, value, onChange, error };

  switch (schema.type) {
    case 'text':
      return <TextField {...commonProps} />;

    case 'heading':
      return <HeadingField {...commonProps} />;

    case 'longText':
      return <TextArea {...commonProps} />;

    case 'url':
      return <UrlField {...commonProps} />;

    case 'richText':
      return <RichTextField {...commonProps} />;

    case 'content':
      return <ContentField {...commonProps} itemErrors={itemErrors} siblings={siblings} />;

    case 'number':
      return <NumberField {...commonProps} />;

    case 'boolean':
      return <BooleanField {...commonProps} />;

    case 'enum':
      return <EnumField {...commonProps} />;

    case 'choices':
      return <ChoicesField {...commonProps} />;

    case 'date':
      return <DateField {...commonProps} />;

    case 'image':
      return <ImageField {...commonProps} />;

    case 'list': {
      const itemFields = Object.entries(schema.of?.fields || {});
      const [itemField, item] = itemFields[0] || [];
      if (itemFields.length === 1 && item.type === 'reference' && item.to !== 'layout') {
        return <ReferenceListField {...commonProps} itemField={itemField} />;
      }
      return <ArrayField {...commonProps} itemErrors={itemErrors} />;
    }

    case 'reference':
      return <ReferenceField {...commonProps} />;

    case 'table':
      return <TableField {...commonProps} />;

    case 'terms':
      return <TermsField {...commonProps} />;

    default:
      // Fallback: render as text so unmapped types remain editable
      return <TextField {...commonProps} />;
  }
}