// editor/src/components/RecordFields.jsx

import { useState } from 'react';
import BlockCard from '@/components/blocks/BlockCard';
import { NewsSummary } from '@/components/NewsSummary';
import { FieldRenderer } from '@/components/fields/FieldRenderer';
import { SectionField } from '@/components/fields/SectionField';
import { fieldError, nestedErrors } from '@/utils/fieldErrors';
import { inListsOnly } from '@/utils/records';

// Edited elsewhere on the screen: the title above, the text below, and the layout
// and sidebar in the page settings.
const ELSEWHERE = ['title', 'layout', 'sidebarType', 'breadcrumbs'];

// What there is to choose about a story of the news site.
const NEWS_FORM = ['parent', 'departments', 'tags'];

/**
 * RecordFields - what a story or person has besides its text, such as dates and
 * topics, or some fields of a page on a screen of their own. The parent holds the
 * unsaved values and saves them with the text.
 *
 * @param {Object}   schema
 * @param {Object}   fields   - Saved values with the unsaved ones over them
 * @param {Function} onChange - (name, value) => void
 * @param {Object}   errors   - Messages by field name or dotted path
 * @param {Object}   [events] - See BlockCard
 * @param {boolean}  [disabled]
 * @param {string}   [title]
 * @param {string[]} [only]   - The fields to show; all of them if left out
 * @param {Object}   [pageMap] - The page tree, to choose the section from
 * @param {string}   [slug]   - The last part of its URL
 * @param {boolean}  [isNews] - Whether it is a story of the news site, whose details
 *   come from there
 * @param {boolean}  [canDelete] - Whether the user can delete it
 */
export default function RecordFields({
  schema,
  fields,
  onChange,
  errors,
  events,
  disabled,
  title,
  only,
  pageMap,
  slug,
  isNews,
  canDelete,
}) {
  const [expanded, setExpanded] = useState(true);
  const hasErrors = (name) =>
    Object.keys(errors).some((path) => path === name || path.startsWith(`${name}.`));
  const listsOnly = isNews || inListsOnly(schema, fields);
  const shown = Object.entries(schema.fields).filter(([name, { type, pageOnly }]) => {
    if (only) return only.includes(name);
    if (isNews) return NEWS_FORM.includes(name);
    // What keeps it from being published must not be hidden.
    if (pageOnly && listsOnly && !hasErrors(name)) return false;
    return type !== 'composition' && !ELSEWHERE.includes(name);
  });
  // Of the fields that are here: the others are on another screen.
  const errorCount = Object.keys(errors).filter((path) =>
    shown.some(([name]) => path === name || path.startsWith(`${name}.`)),
  ).length;

  return (
    <BlockCard
      name={title || `${schema.label} details`}
      expanded={expanded}
      onExpandedChange={setExpanded}
      errorCount={errorCount}
      events={events}
    >
      <fieldset disabled={disabled} inert={disabled} className="@container min-w-0">
        <div className="grid gap-5 @lg:grid-cols-2">
          {isNews && (
            <div className="min-w-0 @lg:col-span-2">
              <NewsSummary fields={fields} canDelete={canDelete} />
            </div>
          )}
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
                  <SectionField
                    {...props}
                    // For a type that can have pages, what it says there is about the URL.
                    schema={listsOnly && !schema.listOnly ? { ...def, description: undefined } : def}
                    pageMap={pageMap}
                    slug={listsOnly ? undefined : slug}
                  />
                ) : (
                  <FieldRenderer {...props} itemErrors={nestedErrors(errors, name)} siblings={fields} />
                )}
              </div>
            );
          })}
        </div>
      </fieldset>
    </BlockCard>
  );
}
