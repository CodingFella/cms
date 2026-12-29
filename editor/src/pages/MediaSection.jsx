// editor/src/pages/MediaSection.jsx

import { useState } from 'react';
import Breadcrumb from '@/components/nav/Breadcrumb';
import MediaBrowser from '@/components/media/MediaBrowser';
import MediaDetails from '@/components/media/MediaDetails';
import { useAuth } from '@/contexts/AuthContext';
import { useMediaLibrary } from '@/hooks/useMediaLibrary';
import { canDeleteMedia, canEditMedia } from '@/utils/media';

/** MediaSection - the media library: every image that pages can use. */
export default function MediaSection() {
  const { user } = useAuth();
  const library = useMediaLibrary();
  const [open, setOpen] = useState(null);
  const canEdit = canEditMedia(user);
  const close = () => setOpen(null);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto [--gutter:3.75rem]">
      <Breadcrumb items={[{ label: 'Media' }]} />
      <div className="shrink-0 border-b border-line px-(--gutter) pb-5 pt-1">
        <h1 className="text-[32px] font-medium leading-10">Media</h1>
      </div>
      <div className="flex flex-1 flex-col px-(--gutter) py-7.5">
        <MediaBrowser
          library={library}
          onSelect={setOpen}
          onUpload={canEdit ? library.upload : undefined}
        />
      </div>

      {open && (
        <MediaDetails
          media={open}
          canEdit={canEdit}
          onSaved={library.replace}
          onDeleted={
            canDeleteMedia(user)
              ? () => {
                  library.reload();
                  close();
                }
              : undefined
          }
          onClose={close}
        />
      )}
    </div>
  );
}
