// editor/src/components/preview/PreviewFrame.jsx

import { useEffect, useRef, useState } from 'react';

const BLANK = '<!doctype html><html><head></head><body></body></html>';

/**
 * PreviewFrame - shows a rendered page in an iframe. New HTML is swapped into
 * the open document rather than loaded, so the preview keeps its scroll
 * position and doesn't flash on every keystroke.
 *
 * @param {string|null} html
 * @param {string}      [className]
 * @param {Object}      [style]
 */
export default function PreviewFrame({ html, className, style }) {
  const ref = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!ready || html === null) return;
    const doc = ref.current.contentDocument;
    const next = new DOMParser().parseFromString(html, 'text/html');
    doc.documentElement.lang = next.documentElement.lang;
    // Replacing an unchanged head would reload the stylesheet.
    if (doc.head.innerHTML !== next.head.innerHTML) doc.head.replaceWith(next.head);
    doc.body.replaceWith(next.body);
  }, [ready, html]);

  function handleLoad() {
    // The preview shows this page only: following a link would leave it.
    ref.current.contentDocument.addEventListener('click', (event) => {
      if (event.target.closest('a')) event.preventDefault();
    });
    setReady(true);
  }

  return (
    <iframe
      ref={ref}
      title="Page preview"
      srcDoc={BLANK}
      onLoad={handleLoad}
      // Same origin so we can write to it, but no scripts or form posts.
      sandbox="allow-same-origin"
      className={className}
      style={style}
    />
  );
}
