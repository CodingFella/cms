// editor/src/components/RecordFields.jsx

import { useState } from 'react';
import BlockCard from '@/components/blocks/BlockCard';
import { NewsSummary } from '@/components/NewsSummary';
import { RecordFieldGrid } from '@/components/RecordFieldGrid';
import { externalFields } from '@/utils/externalStory';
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
 * @param {boolean}  [isElsewhere] - Whether it is a story on any other site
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
  isElsewhere,
  canDelete,
}) {
  const [expanded, setExpanded] = useState(true);
  const hasErrors = (name) =>
    Object.keys(errors).some((path) => path === name || path.startsWith(`${name}.`));
  const listsOnly = isNews || isElsewhere || inListsOnly(schema, fields);
  const external = isElsewhere ? externalFields(schema) : [];
  const others = Object.entries(schema.fields).filter(([name, { type, pageOnly }]) => {
    if (only) return only.includes(name);
    if (isNews) return NEWS_FORM.includes(name);
    if (isElsewhere) return hasErrors(name) && !ELSEWHERE.includes(name) && !external.some(([shown]) => shown === name);
    // What keeps it from being published must not be hidden.
    if (pageOnly && listsOnly && !hasErrors(name)) return false;
    return type !== 'composition' && !ELSEWHERE.includes(name);
  });
  const shown = [...external, ...others].map(([name, def]) =>
    // For a type that can have pages, what it says there is about the URL.
    name === 'parent' && listsOnly && !isElsewhere && !schema.listOnly
      ? [name, { ...def, description: undefined }]
      : [name, def],
  );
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
      <RecordFieldGrid
        shown={shown}
        fields={fields}
        onChange={onChange}
        errors={errors}
        pageMap={pageMap}
        slug={listsOnly ? undefined : slug}
        disabled={disabled}
      >
        {isNews && <NewsSummary fields={fields} canDelete={canDelete} />}
      </RecordFieldGrid>
    </BlockCard>
  );
}
