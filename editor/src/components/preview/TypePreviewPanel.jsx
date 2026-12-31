// editor/src/components/preview/TypePreviewPanel.jsx

import { useTypePreview } from '@/hooks/useTypePreview';
import BlockFrame from '@/components/preview/BlockFrame';
import PreviewShell from '@/components/preview/PreviewShell';

/**
 * TypePreviewPanel - a block of the type as visitors would see it, with what is in
 * the form and the type's unsaved changes.
 *
 * @param {Object|null} type   - As last saved; null for a new one
 * @param {Object}      draft  - See utils/typeDraft
 * @param {Object}      fields - What the block holds, from useTypeSample
 * @param {Object}      panel  - From usePreviewPanel
 */
export default function TypePreviewPanel({ type, draft, fields, panel }) {
  const { html, blank, error } = useTypePreview(type, draft, fields);
  return (
    <PreviewShell panel={panel} error={error}>
      {(frame) =>
        blank ? (
          <p className="px-5 py-12 text-center text-ink-muted">
            {draft.fields.length ? 'Fill in the form to see the block.' : 'Add a field to see the block.'}
          </p>
        ) : (
          <BlockFrame html={html} {...frame} />
        )
      }
    </PreviewShell>
  );
}
