// editor/src/components/fields/ImageField.jsx

import { useState, useId } from 'react';
import Button from '@/components/Button';
import MediaDetails from '@/components/media/MediaDetails';
import MediaPicker from '@/components/media/MediaPicker';
import { ImageIcon } from '@/components/icons';
import { useAuth } from '@/contexts/AuthContext';
import { useMedia } from '@/hooks/useMedia';
import { canEditMedia } from '@/utils/media';
import { Field } from './Field';
import { controlClass } from './styles';

/**
 * ImageField - an image from the media library, stored as its ID.
 *
 * The alt text belongs to the image and is shared by every page using it, so it
 * is edited in the image's own dialog and saved there, not with the page.
 */
export function ImageField({ name, schema, value = '', onChange, error }) {
  const { user } = useAuth();
  const canEdit = canEditMedia(user);
  const [open, setOpen] = useState(null); // 'picker' | 'details'
  // The image just picked or described, shown without waiting for a fetch.
  const [latest, setLatest] = useState(null);
  const { media: loaded, error: loadError } = useMedia(value);
  const media = latest?.id === value ? latest : loaded;
  const labelId = useId();
  const close = () => setOpen(null);

  return (
    <Field schema={schema} name={name} labelId={labelId} error={error}>
      <div role="group" aria-labelledby={labelId} className={`${controlClass(error)} flex items-center gap-4 p-3`}>
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xs bg-panel text-ink-faint">
          {value && media ? (
            <img src={media.thumbnail} alt="" className="max-h-full max-w-full object-contain" />
          ) : (
            <ImageIcon className="size-6" />
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col items-start gap-2.5">
          {value && (
            <div className="w-full">
              <p className="truncate font-semibold">
                {media ? media.filename : loadError || 'Loading...'}
              </p>
              {media && (
                <p className={`line-clamp-2 text-xs ${media.alt ? 'text-ink-muted' : 'text-warning'}`}>
                  {media.alt ? `Alt text: ${media.alt}` : 'No alt text'}
                </p>
              )}
            </div>
          )}
          {canEdit ? (
            <div className="flex flex-wrap gap-x-4 gap-y-2.5">
              {value ? (
                <>
                  {media && !media.sample && <TextButton onClick={() => setOpen('details')}>Edit alt text</TextButton>}
                  <TextButton onClick={() => setOpen('picker')}>Change</TextButton>
                  <TextButton onClick={() => onChange('')}>Remove</TextButton>
                </>
              ) : (
                <Button variant="secondary" onClick={() => setOpen('picker')}>
                  Choose an image
                </Button>
              )}
            </div>
          ) : (
            !value && <p className="text-ink-muted">No image</p>
          )}
        </div>
      </div>

      {open === 'picker' && (
        <MediaPicker
          onClose={close}
          onSelect={(picked) => {
            setLatest(picked);
            onChange(picked.id);
            close();
          }}
        />
      )}
      {open === 'details' && (
        <MediaDetails media={media} canEdit={canEdit} onSaved={setLatest} onClose={close} />
      )}
    </Field>
  );
}

function TextButton(props) {
  return (
    <button type="button" className="text-ink-muted underline hover:text-ink" {...props} />
  );
}
