// editor/src/components/document/BackgroundMenu.jsx

import { createPortal } from 'react-dom';
import { useEditorState } from '@tiptap/react';
import { ChevronDown } from '@/components/icons';
import { useToolbarMenu } from '@/hooks/useToolbarMenu';
import BackgroundSwatches, { Swatch } from './BackgroundSwatches';
import { NO_BACKGROUND, currentBackground, showBackgroundTargets } from './blockBackground';

/**
 * BackgroundMenu - the toolbar's button for the color behind the selected blocks
 * and text, or behind the text at the cursor.
 *
 * @param {Object}   editor
 * @param {Object[]} backgrounds - [{ value, label, color }]
 */
export default function BackgroundMenu({ editor, backgrounds }) {
  const { position, toggle, close, buttonRef, menuRef } = useToolbarMenu({ width: 168, height: 84 });
  const current = useEditorState({
    editor,
    selector: ({ editor }) => currentBackground(editor),
  });
  const chosen = backgrounds.find(({ value }) => value === current);
  const name = chosen?.label ?? (current === 'mixed' ? 'Mixed' : 'None');

  return (
    <div className="flex items-center gap-0.5">
      <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
      <button
        ref={buttonRef}
        type="button"
        title={current ? 'Background' : 'This block has a background of its own'}
        aria-label={`Background: ${name}`}
        aria-haspopup="menu"
        aria-expanded={!!position}
        disabled={!current}
        onMouseDown={(event) => event.preventDefault()}
        onMouseEnter={() => showBackgroundTargets(editor, true)}
        onMouseLeave={() => showBackgroundTargets(editor, false)}
        onClick={toggle}
        className={`flex h-(--toolbar-button,1.5rem) items-center gap-1.5 rounded px-2 disabled:cursor-default disabled:opacity-40 ${
          position ? 'bg-panel-active' : 'enabled:hover:bg-panel'
        }`}
      >
        <Swatch color={chosen?.color} className="size-4.5" />
        <ChevronDown className="h-1.5 w-2.5 text-ink-muted" />
      </button>

      {position &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label="Background"
            style={position}
            className="fixed z-50 w-max rounded border border-line-strong bg-white shadow-lg"
          >
            <BackgroundSwatches
              inMenu
              backgrounds={backgrounds}
              current={current ?? NO_BACKGROUND}
              onSelect={(value) => {
                close();
                editor.chain().focus().setBackground(value).run();
              }}
            />
          </div>,
          document.body,
        )}
    </div>
  );
}
