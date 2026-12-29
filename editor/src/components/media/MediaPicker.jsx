// editor/src/components/media/MediaPicker.jsx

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
