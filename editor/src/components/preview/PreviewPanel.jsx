// editor/src/components/preview/PreviewPanel.jsx

import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { usePagePreview } from '@/hooks/usePagePreview';
import { previewFrame } from '@/utils/previewFrame';
import PreviewDivider from '@/components/preview/PreviewDivider';
import PreviewFrame from '@/components/preview/PreviewFrame';
import {
  DesktopIcon,
  ExternalLinkIcon,
  FitWidthIcon,
  PhoneIcon,
  TabletIcon,
} from '@/components/icons';

const DEVICE_BUTTONS = [
  { device: 'fit', label: 'Panel width', Icon: FitWidthIcon },
  { device: 'desktop', label: 'Desktop', Icon: DesktopIcon },
  { device: 'tablet', label: 'Tablet', Icon: TabletIcon },
  { device: 'phone', label: 'Phone', Icon: PhoneIcon },
];

const iconButton =
  'flex size-7 items-center justify-center rounded-control hover:bg-panel hover:text-ink';

/**
 * PreviewPanel - the page as visitors would see it, beside the editor. Stays
 * in view below the action bar while the editor scrolls.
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

  const [dragging, setDragging] = useState(false);
  const areaRef = useRef(null);
  const [area, setArea] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setArea({ width, height });
    });
    observer.observe(areaRef.current);
    return () => observer.disconnect();
  }, []);

  const frame = previewFrame(panel.device, area);

  return (
    <section
      aria-label="Preview"
      style={{ width: `${panel.share}%` }}
      className="sticky top-14 hidden h-[calc(100vh-3.5rem)] shrink-0 flex-col border-l border-line bg-panel lg:flex"
    >
      <PreviewDivider panel={panel} dragging={dragging} onDraggingChange={setDragging} />

      <div className="flex h-12 shrink-0 items-center gap-0.5 border-b border-line bg-white px-3 text-ink-muted">
        {DEVICE_BUTTONS.map(({ device, label, Icon }) => {
          const selected = device === panel.device;
          return (
            <button
              key={device}
              type="button"
              aria-label={label}
              title={label}
              aria-pressed={selected}
              onClick={() => panel.setDevice(device)}
              className={`${iconButton} ${selected ? 'bg-panel-active text-ink' : ''}`}
            >
              <Icon className="size-4" />
            </button>
          );
        })}
        <span className="ml-2 truncate text-xs tabular-nums">
          {Math.round(frame.width)} px
          {frame.scale < 1 && ` at ${Math.round(frame.scale * 100)}%`}
        </span>
        {error && (
          <span role="status" title={error} className="ml-auto truncate text-xs text-danger-ink">
            Preview could not update
          </span>
        )}
        <a
          href={`/preview/page/${page.id}`}
          target="_blank"
          rel="noopener"
          aria-label="Open last saved draft in a new tab"
          title="Open last saved draft in a new tab"
          className={`${iconButton} shrink-0 ${error ? 'ml-1.5' : 'ml-auto'}`}
        >
          <ExternalLinkIcon className="size-4" />
        </a>
      </div>

      <div ref={areaRef} className="relative min-h-0 flex-1 overflow-hidden">
        <PreviewFrame
          html={html}
          // The iframe would swallow the pointer while the divider is dragged.
          className={`absolute left-0 top-0 origin-top-left bg-white ${
            frame.y ? 'outline outline-line-control' : ''
          } ${dragging ? 'pointer-events-none' : ''}`}
          style={{
            width: frame.width,
            height: frame.height,
            transform: `translate(${frame.x}px, ${frame.y}px) scale(${frame.scale})`,
          }}
        />
      </div>
    </section>
  );
}
