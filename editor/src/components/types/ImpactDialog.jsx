// editor/src/components/types/ImpactDialog.jsx

import ConfirmDialog from '@/components/ConfirmDialog';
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
  return (
    <ConfirmDialog
      title={`Save changes to ${label}?`}
      confirmLabel="Save anyway"
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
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
    </ConfirmDialog>
  );
}
