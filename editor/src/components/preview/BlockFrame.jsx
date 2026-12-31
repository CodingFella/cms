// editor/src/components/preview/BlockFrame.jsx

import { useEffect, useRef, useState } from 'react';

const LONGEST_WAIT = 3000; // ms; then a frame that never reports is shown anyway

/**
 * BlockFrame - shows a rendered block, whose scripts run. The frame counts as another
 * site, so they can't reach the editor or the session.
 *
 * New HTML loads in a second frame behind the first, which it then replaces, so that
 * nothing flashes. The scripts start over that way, as they must: they set up the
 * elements they find. What was scrolled or opened goes along (assets/js/preview-frame.js).
 *
 * @param {string|null} html
 * @param {string}      [className]
 * @param {Object}      [style]
 */
export default function BlockFrame({ html, className = '', style }) {
  // The one that shows, and the one that loads: { id, html, ready }
  const [frames, setFrames] = useState([]);
  const [latest, setLatest] = useState({ id: 0, html: null });
  if (html !== latest.html) {
    const id = latest.id + 1;
    setLatest({ id, html });
    if (html !== null) setFrames([...frames.filter((f) => f.ready), { id, html, ready: false }]);
  }

  const elements = useRef(new Map());
  const lastState = useRef(null); // of the frame that shows

  useEffect(() => {
    const show = (id) =>
      setFrames((prev) =>
        prev.filter((f) => f.id >= id).map((f) => (f.id === id ? { ...f, ready: true } : f)),
      );

    function handleMessage({ source, data }) {
      if (!source) return;
      const [id] = [...elements.current].find(([, el]) => el.contentWindow === source) || [];
      if (!id) return;
      if (data?.type === 'loaded') {
        // Its origin is opaque, so there is none to name. This is only a scroll position.
        source.postMessage({ type: 'restore', last: lastState.current }, '*');
      } else if (data?.type === 'ready') {
        show(id);
      }
      if (data?.type === 'ready' || data?.type === 'state') {
        lastState.current = { scroll: data.scroll, items: data.items };
      }
    }
    window.addEventListener('message', handleMessage);
    const timer = setTimeout(() => show(latest.id), LONGEST_WAIT);
    return () => {
      window.removeEventListener('message', handleMessage);
      clearTimeout(timer);
    };
  }, [latest.id]);

  return frames.map((frame) => {
    const isWaiting = !frame.ready;
    return (
      <iframe
        key={frame.id}
        ref={(el) => {
          if (el) elements.current.set(frame.id, el);
          else elements.current.delete(frame.id);
        }}
        title={isWaiting ? undefined : 'Block preview'}
        aria-hidden={isWaiting || undefined}
        tabIndex={isWaiting ? -1 : undefined}
        srcDoc={frame.html}
        // No allow-same-origin: with it, scripts could take the sandbox off.
        sandbox="allow-scripts"
        className={`${className} ${isWaiting ? 'pointer-events-none opacity-0' : ''}`}
        style={style}
      />
    );
  });
}
