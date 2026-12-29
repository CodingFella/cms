// editor/src/components/types/ImpactDialog.jsx

import { createPortal } from 'react-dom';
import Button from '@/components/Button';
import { useModalFocus } from '@/hooks/useModalFocus';
import { templateUses } from '@/utils/typeStarter';
import { labelForPath } from '@/utils/typeDraft';

function describe({ kind, field, count, message }, { saved, next, template }) {
  const label = labelForPath(kind === 'removed' ? saved : next, field);
  const entries = count === 1 ? '1 entry' : `${count} entries`;

  switch (kind) {
    case 'removed':
      return {
        title: `${label} was removed.`,
        body: `${entries} ${count === 1 ? 'has' : 'have'} a value for it. Editors will no longer see it, but the values are kept.${
          templateUses(template, field) ? ' The template still uses it, so remove it there too.' : ''
        }`,
      };
    case 'formatting':
      return {
        title: `${label} allows less formatting.`,
        body: `${entries} will lose that formatting the next time ${count === 1 ? 'it is' : 'they are'} saved.`,
      };
    default:
      if (message === 'Required field is missing') {
        return {
          title: `${label} is now required.`,
          body: `${entries} ${count === 1 ? 'has' : 'have'} no value for it. Editors must fill it in the next time they save ${count === 1 ? 'that entry' : 'those entries'}.`,
        };
      }
      return {
        title: `${label} has new rules.`,
        body: `${entries} must be fixed before ${count === 1 ? 'it' : 'they'} can be saved again: ${message}.`,
      };
  }
}

/**
 * ImpactDialog - asks before saving a type change that affects saved content.
 *
 * @param {Array}    changes  - From POST /editor/types/:name/impact
 * @param {Object}   saved    - Schema as last saved
 * @param {Object}   next     - Schema about to be saved
 * @param {string}   template - Template about to be saved
 * @param {string}   label    - The type's label
 */
export default function ImpactDialog({ changes, saved, next, template, label, onConfirm, onCancel }) {
  const modal = useModalFocus(onCancel);

  return createPortal(
    <div className="fixed inset-0 z-50 flex overflow-y-auto bg-white/75 p-6 backdrop-blur-sm" onClick={onCancel}>
      <div
        {...modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="impact-title"
        onClick={(e) => e.stopPropagation()}
        className="m-auto w-full max-w-130 rounded border border-line bg-white p-7.5 shadow-2xl outline-none"
      >
        <h2 id="impact-title" className="mb-3 text-xl font-medium">
          Save changes to {label}?
        </h2>
        <p className="text-ink-muted">
          Content on this computer already uses this type. Other sites running it may have more.
        </p>
        <ul className="mt-3.5 rounded border border-line">
          {changes.map((change) => {
            const { title, body } = describe(change, { saved, next, template });
            return (
              <li key={`${change.kind} ${change.field}`} className="border-line px-4 py-3 not-first:border-t">
                <p className="font-semibold">{title}</p>
                <p className="text-ink-muted">{body}</p>
              </li>
            );
          })}
        </ul>
        <div className="mt-6 flex justify-end gap-2.5">
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button onClick={onConfirm}>Save anyway</Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
