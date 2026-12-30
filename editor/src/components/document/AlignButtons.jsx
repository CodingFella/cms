// editor/src/components/document/AlignButtons.jsx

import { useEditorState } from '@tiptap/react';
import ToolbarButton from '@/components/fields/ToolbarButton';
import { AlignCenterIcon, AlignLeftIcon } from '@/components/icons';
import { currentAlign, showAlignTargets } from './sectionAlign';

const OPTIONS = [
  { align: 'left', title: 'Align section left', Icon: AlignLeftIcon },
  { align: 'center', title: 'Center section', Icon: AlignCenterIcon },
];

/** AlignButtons - aligns the text section at the cursor, or the selected paragraphs. */
export default function AlignButtons({ editor }) {
  const current = useEditorState({
    editor,
    selector: ({ editor }) => currentAlign(editor.state),
  });

  return (
    <div
      role="group"
      aria-label="Alignment"
      className="flex items-center gap-0.5"
      onMouseEnter={() => showAlignTargets(editor, true)}
      onMouseLeave={() => showAlignTargets(editor, false)}
    >
      <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
      {OPTIONS.map(({ align, title, Icon }) => (
        <ToolbarButton
          key={align}
          title={title}
          active={current === align}
          disabled={!current}
          onClick={() => editor.chain().focus().setSectionAlign(align).run()}
        >
          <Icon className="size-(--toolbar-icon,0.75rem)" />
        </ToolbarButton>
      ))}
    </div>
  );
}
