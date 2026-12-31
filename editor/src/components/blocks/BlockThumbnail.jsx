// editor/src/components/blocks/BlockThumbnail.jsx

import { ImageIcon } from '@/components/icons';

const LINE = 'h-1.5 rounded-[1px] bg-line-strong';

// One wireframe shape per field, by field type.
function shapeFor(name, type) {
  if (/button(text|label)/i.test(name)) return <div className="h-2.5 w-1/4 rounded-[1px] bg-ink" />;
  if (/url$/i.test(name)) return null;
  switch (type) {
    case 'heading':
      return <div className="h-2.5 w-2/3 rounded-[1px] bg-ink-faint" />;
    case 'text':
    case 'longText':
      return <div className={`${LINE} w-1/2`} />;
    case 'richText':
      return (
        <div className="flex w-4/5 flex-col gap-2">
          <div className={LINE} />
          <div className={LINE} />
          <div className={LINE} />
          <div className={`${LINE} w-2/3`} />
        </div>
      );
    case 'image':
      return (
        <div className="flex h-14 w-4/5 items-center justify-center rounded-[1px] bg-line-strong text-white">
          <ImageIcon className="size-6" />
        </div>
      );
    case 'list':
      return (
        <div className="flex w-4/5 flex-col gap-1.5">
          <div className="h-4 rounded-[1px] bg-line-strong" />
          <div className="h-4 rounded-[1px] bg-line-strong" />
          <div className="h-4 rounded-[1px] bg-line-strong" />
        </div>
      );
    case 'table':
      return (
        <div className="grid w-4/5 grid-cols-3 gap-1">
          <div className="col-span-3 h-3 rounded-[1px] bg-ink-faint" />
          {Array.from({ length: 9 }, (_, i) => (
            <div key={i} className="h-2.5 rounded-[1px] bg-line-strong" />
          ))}
        </div>
      );
    default:
      return null; // settings (enum, boolean, ...) have no visual shape
  }
}

/**
 * BlockThumbnail - a wireframe sketched from a block type's schema, so new
 * content types get a picture in the block picker without any setup.
 */
export default function BlockThumbnail({ schema }) {
  const shapes = Object.entries(schema?.fields || {})
    .map(([name, field]) => [name, shapeFor(name, field.type)])
    .filter(([, shape]) => shape);

  return (
    <div
      className="flex aspect-3/2 flex-col items-center justify-center gap-2.5 overflow-hidden rounded-xs bg-panel"
      aria-hidden="true"
    >
      {shapes.map(([name, shape]) => (
        <div key={name} className="flex w-full justify-center">
          {shape}
        </div>
      ))}
    </div>
  );
}
