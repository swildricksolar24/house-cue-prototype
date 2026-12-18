import { useRef, useState, type DragEvent } from 'react';
import { Button } from '../../../components/Button/Button';
import './_photo-drop.css';

/**
 * Review change: the item page's photo holder (C23, was a plain "Photo of the unit" placeholder) takes a photo: drag one
 * onto it, or Browse inside it opens the file picker. The photo then fills the holder, with Replace and Remove on it.
 * Only images are taken; anything else shows a line under the holder. Review change: the photo is kept (onChange gets it
 * as a JPEG data URL, shrunk to 1200px on its long side; value shows it again later). Web and phone; the phone's copy says "Add a photo" since there's nothing to drag there. Not a screen.
 */
/** A picked image as a JPEG data URL, at most 1200px on its long side (small enough to keep in the tab's storage) */
export const shrink = (file: File, max = 1200): Promise<string> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('unreadable'));
    };
    img.src = url;
  });

export function PhotoDrop({
  label,
  height,
  compact = false,
  value,
  onChange,
}: {
  label: string;
  height: number;
  compact?: boolean;
  /** The kept photo (a data URL), if any */
  value?: string;
  /** Called with the new photo, or null when it's removed; return false if it couldn't be kept */
  onChange?: (photo: string | null) => boolean | void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string | null>(value ?? null);
  const [over, setOver] = useState(false);
  const [error, setError] = useState('');

  const take = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return setError('That isn’t a photo. Choose a JPG, PNG or HEIC image.');
    let url: string;
    try {
      url = await shrink(file);
    } catch {
      return setError('That photo couldn’t be opened. Try another one.');
    }
    setPhoto(url);
    setError(onChange?.(url) === false ? 'This photo is too big to keep. It shows until you leave the page.' : '');
  };
  const remove = () => {
    setPhoto(null);
    setError('');
    onChange?.(null);
  };
  const browse = () => input.current?.click();
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    take(e.dataTransfer.files[0]);
  };
  const onDragOver = (e: DragEvent) => {
    e.preventDefault();
    if (!over) setOver(true);
  };

  return (
    <div className="hc-photo-drop-wrap">
      <div
        className={['hc-photo-drop', over && 'hc-photo-drop--over', photo && 'hc-photo-drop--filled'].filter(Boolean).join(' ')}
        style={{ height }}
        onDragOver={onDragOver}
        onDragEnter={onDragOver}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
      >
        {photo ? (
          <>
            <img className="hc-photo-drop__img" src={photo} alt={label} />
            <div className="hc-photo-drop__actions">
              <Button variant="secondary" size="tiny" onClick={browse}>
                Replace
              </Button>
              <Button variant="secondary" size="tiny" onClick={remove}>
                Remove
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="hc-small-semibold">{over ? 'Drop the photo here' : compact ? 'Add a photo of the unit' : 'Drag a photo of the unit here'}</p>
            {!over && (
              <>
                {!compact && <p className="hc-small hc-muted">or</p>}
                <Button variant="secondary" size="small" onClick={browse}>
                  Browse
                </Button>
              </>
            )}
          </>
        )}
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          aria-label={label}
          onChange={(e) => {
            take(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
      {error && (
        <p className="hc-small hc-photo-drop__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
