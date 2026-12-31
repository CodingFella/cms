// editor/src/components/document/TextRowHandle.jsx

import DragGhost from '@/components/DragGhost';
import DropLine from '@/components/DropLine';
import RowHandle from '@/components/RowHandle';
import { isList } from '@/components/fields/richTextLists';
import { textRowName } from '@/components/fields/richTextStyles';
import { usePageDocumentContext } from '@/contexts/PageDocumentContext';
import { useTextRow } from '@/hooks/useTextRow';
import BackgroundSwatches from './BackgroundSwatches';
import { backgroundAt } from './blockBackground';
import FullWidthItem from './FullWidthItem';
import ListColumns from './ListColumns';

/**
 * TextRowHandle - the dots beside a paragraph, heading, list or quote of the page
 * document, the same as those beside a block. Put it next to the document, in an
 * element with `relative`.
 *
 * @param {Object}   editor
 * @param {Object[]} backgrounds - [{ value, label, color }]
 * @param {Function} onRemove    - (pos, name, byTouch) => void
 */
export default function TextRowHandle({ editor, backgrounds, onRemove }) {
  const {
    rowRef,
    ghostRef,
    row,
    pointed,
    dragging,
    dropTop,
    menuOpen,
    setMenuOpen,
    canMove,
    move,
    startDrag,
  } = useTextRow(editor);
  const { fullWidthOf } = usePageDocumentContext();
  if (!row) return null;

  const name = textRowName(row.node);
  const fullWidth = menuOpen && fullWidthOf(row.pos);
  const text = row.node.textBetween(0, row.node.content.size, ' ').slice(0, 60);

  return (
    <>
      <div
        ref={rowRef}
        data-row
        data-pointed={pointed || undefined}
        className={`pointer-events-none absolute inset-x-0 rounded-sm ${dragging ? 'bg-white/60' : ''}`}
      >
        <RowHandle
          native
          name={`${name}: ${text}`}
          dragging={dragging}
          onDragStart={startDrag}
          open={menuOpen}
          onOpenChange={setMenuOpen}
          canMoveUp={canMove(-1)}
          canMoveDown={canMove(1)}
          onMove={move}
          onRemove={(byTouch) => onRemove(row.pos, name, byTouch)}
          className="pointer-events-auto top-[calc(var(--first-line)-1rem)] -left-7.25 h-8 w-7.25"
        >
          {/* Stays open, so that the choices can be compared. */}
          {isList(row.node) && (
            <ListColumns
              current={row.node.attrs.columns || 1}
              onSelect={(columns) => editor.commands.setListColumns(row.pos, columns)}
            />
          )}
          {backgrounds.length > 0 && (
            <BackgroundSwatches
              backgrounds={backgrounds}
              current={backgroundAt(editor.state.doc, row.pos)}
              onSelect={(value) => {
                setMenuOpen(false);
                editor.chain().setNodeSelection(row.pos).setBackground(value).run();
              }}
            />
          )}
          {fullWidth && <FullWidthItem action={fullWidth} pos={row.pos} />}
        </RowHandle>
      </div>
      {/* The browser takes a picture of it, so it must be drawn, but out of sight. */}
      <DragGhost ref={ghostRef} label={text} className="fixed top-0 -left-[200vw]" />
      {dropTop !== null && (
        <div className="absolute inset-x-0" style={{ top: dropTop }}>
          <DropLine edge="top" flush />
        </div>
      )}
    </>
  );
}
