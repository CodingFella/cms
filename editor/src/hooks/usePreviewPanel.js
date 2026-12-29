// editor/src/hooks/usePreviewPanel.js

import { useState } from 'react';

const MIN_SHARE = 30;
const MAX_SHARE = 70;

/**
 * State of the side-by-side preview. It lives in the shell, above the open
 * page, so it survives moving between pages.
 */
export function usePreviewPanel() {
  const [open, setOpen] = useState(false);
  const [share, setShare] = useState(54); // percent of the editor's width
  const [device, setDevice] = useState('desktop');

  return {
    open,
    toggle: () => setOpen((prev) => !prev),
    share,
    minShare: MIN_SHARE,
    maxShare: MAX_SHARE,
    setShare: (value) =>
      setShare(Math.round(Math.min(MAX_SHARE, Math.max(MIN_SHARE, value)))),
    device,
    setDevice,
  };
}
