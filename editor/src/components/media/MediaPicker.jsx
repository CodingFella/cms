// editor/src/components/media/MediaPicker.jsx

import { useState } from 'react';
import Button from '@/components/Button';
import Drawer from '@/components/Drawer';
import MediaBrowser from '@/components/media/MediaBrowser';
import { useMediaLibrary } from '@/hooks/useMediaLibrary';

/**
 * MediaPicker - drawer for choosing an image from the library, or adding one.
 *
 * @param {Function} onSelect - (media) => void
 * @param {Function} onClose
 */
export default function MediaPicker({ onSelect, onClose }) {
  const library = useMediaLibrary();

  // A single upload is almost always the image they came here to use.
  async function handleUpload(files) {
    const added = await library.upload(files);
    if (files.length === 1 && added.length === 1) onSelect(added[0]);
  }

  return (
    <Drawer title="Choose an image" onClose={onClose}>
      <MediaBrowser library={library} onSelect={onSelect} onUpload={handleUpload} />
    </Drawer>
  );
}

/**
 * ManyMediaPicker - the same for several images at once. They come in the order in
 * which they were picked, and uploaded ones are picked right away.
 *
 * @param {string}   itemLabel - What one of them is called, such as "photo"
 * @param {number}   [max]     - How many there is room for
 * @param {Function} onSelect  - (media[]) => void
 * @param {Function} onClose
 */
export function ManyMediaPicker({ itemLabel, max = Infinity, onSelect, onClose }) {
  const library = useMediaLibrary();
  const [picked, setPicked] = useState([]);
  const isFull = picked.length >= max;
  const count = `${picked.length} ${itemLabel}${picked.length === 1 ? '' : 's'}`;

  const toggle = (media) =>
    setPicked((prev) => {
      if (prev.some(({ id }) => id === media.id)) return prev.filter(({ id }) => id !== media.id);
      return prev.length < max ? [...prev, media] : prev;
    });

  async function handleUpload(files) {
    const added = await library.upload(files);
    setPicked((prev) => [...prev, ...added].slice(0, max));
  }

  return (
    <Drawer title={`Choose ${itemLabel}s`} onClose={onClose}>
      <MediaBrowser
        library={library}
        onSelect={toggle}
        onUpload={handleUpload}
        picked={picked.map(({ id }) => id)}
        isFull={isFull}
      />
      <div className="sticky -bottom-15 -mx-6 -mb-15 mt-10 flex items-center gap-4 border-t border-line bg-white px-6 py-4 md:-mx-15 md:px-15">
        <Button onClick={() => onSelect(picked)} disabled={!picked.length} className="h-10 px-4">
          {picked.length ? `Add ${count}` : `Add ${itemLabel}s`}
        </Button>
        <p role="status" className="text-ink-muted">
          {isFull ? `${count} picked. There is no room for more.` : picked.length ? `${count} picked` : 'Click each one you want, in order.'}
        </p>
      </div>
    </Drawer>
  );
}
