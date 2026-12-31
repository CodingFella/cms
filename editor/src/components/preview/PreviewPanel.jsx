// editor/src/components/preview/PreviewPanel.jsx

import { useImperativeHandle } from 'react';
import { usePagePreview } from '@/hooks/usePagePreview';
import PreviewFrame from '@/components/preview/PreviewFrame';
import PreviewShell from '@/components/preview/PreviewShell';

/**
 * PreviewPanel - the page as visitors would see it, beside the editor.
 *
 * @param {Object} ref         - Receives { refresh }; call it after each edit
 * @param {Object} page
 * @param {Object} documentRef - Ref to the page document's { readDraft }
 * @param {Object} [fieldsRef] - See usePagePreview
 * @param {Object} panel       - From usePreviewPanel
 */
export default function PreviewPanel({ ref, page, documentRef, fieldsRef, panel }) {
  const { html, error, refresh } = usePagePreview(page, documentRef, fieldsRef);
  useImperativeHandle(ref, () => ({ refresh }), [refresh]);

  return (
    <PreviewShell panel={panel} error={error} newTabUrl={`/preview/page/${page.id}`}>
      {(frame) => <PreviewFrame html={html} {...frame} />}
    </PreviewShell>
  );
}
