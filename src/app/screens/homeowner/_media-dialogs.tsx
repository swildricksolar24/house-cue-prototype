import { useEffect, useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Upload } from '../../../components/Upload/Upload';
import { usePrototype } from '../../prototype/PrototypeContext';
import { FormDialog } from '../../shells/EditDialog';
import { plural } from '../../format';
import './_media-dialogs.css';

/**
 * Review change: the New job page's Add photo / Add video / Record sound buttons open these dialogs (FormDialog: a
 * centred dialog on web, a bottom sheet on the phone). What was added is listed on the card by MediaAttachments.
 * - Add photos: a drop zone (browse or drop real photos; they show as thumbnails) and, on the phone, Take a photo (adds
 *   a sample photo). Up to 10, each with Remove.
 * - Add a video: one video, up to 60 seconds; the drop zone shows it as done (name · length · size) with Replace file.
 *   On the phone, Record a video adds a sample 0:24 clip.
 * - Record a sound: Ready → Recording (timer, moving level bars, Stop; stops by itself at 0:30) → Recorded (length,
 *   Play, Record again). Prototype only: no microphone is used.
 */

export type MediaPhoto = { id: string; name: string; url?: string };
export type MediaVideo = { name: string; seconds?: number; size: string; url?: string };
export type MediaSound = { seconds: number };
export type MediaKind = 'photo' | 'video' | 'sound';

const MAX_PHOTOS = 10;
const MAX_VIDEO = 60;
const MAX_SOUND = 30;

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const megabytes = (bytes: number) => `${(bytes / 1048576).toFixed(1)} MB`;
let nextId = 0;
const uid = () => `media-${++nextId}`;

/** Small line glyphs for the attachment rows (the icon set has no camera, video or sound icon) */
function MediaGlyph({ kind }: { kind: MediaKind }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {kind === 'photo' ? (
        <>
          <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
          <circle cx="12" cy="13" r="3.5" />
        </>
      ) : kind === 'video' ? (
        <>
          <rect x="3" y="6" width="13" height="12" rx="2" />
          <path d="M16 10l5-3v10l-5-3" />
        </>
      ) : (
        <path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2" />
      )}
    </svg>
  );
}

/**
 * Review change: photo thumbnails, each with a round Remove (×) at its top right (the Add photos dialog's list, shared
 * so the claim photos on C25 and the pro's finished-work photos on V47 work the same). onRemove left out: no Remove
 * (e.g. once sent). add: a last tile, e.g. an Add photo button. A photo with no file shows a placeholder.
 */
export function PhotoThumbs({ photos, onRemove, add, label }: { photos: MediaPhoto[]; onRemove?: (id: string) => void; add?: ReactNode; label?: string }) {
  if (!photos.length && !add) return null;
  return (
    <ul className="hc-media__thumbs" aria-label={label ?? plural(photos.length, 'photo')}>
      {photos.map((p) => (
        <li key={p.id} className="hc-media__thumb">
          {p.url ? <img src={p.url} alt={p.name} /> : <ImagePlaceholder label={p.name} height="100%" />}
          {onRemove && (
            <button type="button" className="hc-media__remove" aria-label={`Remove ${p.name}`} title="Remove" onClick={() => onRemove(p.id)}>
              ×
            </button>
          )}
        </li>
      ))}
      {add && <li className="hc-media__thumb hc-media__thumb--add">{add}</li>}
    </ul>
  );
}

const ErrorLine = ({ children }: { children?: ReactNode }) =>
  children ? (
    <p className="hc-input__error hc-media__error" role="alert">
      {children}
    </p>
  ) : null;

/* ---------------- Add photos ---------------- */
export function PhotoDialog({ photos, onSave, onCancel }: { photos: MediaPhoto[]; onSave: (p: MediaPhoto[]) => void; onCancel: () => void }) {
  const { device } = usePrototype();
  const [list, setList] = useState(photos);
  const [error, setError] = useState<string>();
  const add = (more: MediaPhoto[]) => {
    const all = [...list, ...more];
    setList(all.slice(0, MAX_PHOTOS));
    setError(all.length > MAX_PHOTOS ? `Up to ${MAX_PHOTOS} photos. The first ${MAX_PHOTOS} were kept.` : undefined);
  };
  const full = list.length >= MAX_PHOTOS;
  return (
    <FormDialog
      title="Add photos"
      description="Show the problem up close and from a step back. Up to 10 photos."
      fields={[]}
      values={{}}
      submitLabel="Add photos"
      countsAsEdit={false}
      beforeSave={() => {
        if (list.length) return true;
        setError('Add at least one photo.');
        return false;
      }}
      onSave={() => onSave(list)}
      onCancel={onCancel}
      after={<ErrorLine>{error}</ErrorLine>}
    >
      {!full && (
        <Upload
          accept="image/*"
          multiple
          hint="JPG, PNG or HEIC"
          dropHint="Release to add your photos"
          onFiles={(files) =>
            add(files.filter((f) => f.type.startsWith('image/') || !f.type).map((f) => ({ id: uid(), name: f.name, url: URL.createObjectURL(f) })))
          }
        />
      )}
      {device === 'mobile' && !full && (
        <Button variant="secondary" fullWidth onClick={() => add([{ id: uid(), name: `Photo ${list.length + 1}` }])}>
          Take a photo
        </Button>
      )}
      <PhotoThumbs
        photos={list}
        onRemove={(id) => {
          setList((l) => l.filter((x) => x.id !== id));
          setError(undefined);
        }}
      />
    </FormDialog>
  );
}

/* ---------------- Add a video ---------------- */
export function VideoDialog({ video, onSave, onCancel }: { video?: MediaVideo; onSave: (v: MediaVideo) => void; onCancel: () => void }) {
  const { device } = usePrototype();
  const [v, setV] = useState(video);
  const [error, setError] = useState<string>();
  const choose = (f: File) => {
    const url = URL.createObjectURL(f);
    const picked: MediaVideo = { name: f.name, size: megabytes(f.size), url };
    setV(picked);
    setError(undefined);
    // Read the length from the file; a file the browser can't read keeps just its size
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      const seconds = Math.round(probe.duration);
      if (!Number.isFinite(seconds)) return;
      if (seconds > MAX_VIDEO) {
        setV(undefined);
        setError('That video is longer than 60 seconds. Trim it or pick a shorter one.');
      } else setV((cur) => (cur?.url === url ? { ...cur, seconds } : cur));
    };
    probe.src = url;
  };
  return (
    <FormDialog
      title="Add a video"
      description="A short clip helps the pro see and hear what’s going on. Up to 60 seconds."
      fields={[]}
      values={{}}
      submitLabel="Add video"
      countsAsEdit={false}
      beforeSave={() => {
        if (v) return true;
        setError('Add a video.');
        return false;
      }}
      onSave={() => v && onSave(v)}
      onCancel={onCancel}
      after={<ErrorLine>{error}</ErrorLine>}
    >
      <Upload
        accept="video/*"
        hint="MP4 or MOV · up to 60 seconds"
        dropHint="Release to add your video"
        state={v ? 'done' : 'idle'}
        fileName={v?.name}
        meta={v ? [v.seconds !== undefined ? clock(v.seconds) : null, v.size].filter(Boolean).join(' · ') : undefined}
        onReplace={() => setV(undefined)}
        onFiles={(files) => files[0] && choose(files[0])}
      />
      {device === 'mobile' && !v && (
        <Button
          variant="secondary"
          fullWidth
          onClick={() => {
            setV({ name: 'IMG_2041.mov', seconds: 24, size: '8.2 MB' });
            setError(undefined);
          }}
        >
          Record a video
        </Button>
      )}
    </FormDialog>
  );
}

/* ---------------- Record a sound ---------------- */
type SoundPhase = 'ready' | 'recording' | 'recorded';

export function SoundDialog({ sound, onSave, onCancel }: { sound?: MediaSound; onSave: (s: MediaSound) => void; onCancel: () => void }) {
  const [phase, setPhase] = useState<SoundPhase>(sound ? 'recorded' : 'ready');
  const [seconds, setSeconds] = useState(sound?.seconds ?? 0);
  const [playing, setPlaying] = useState(false);
  const [played, setPlayed] = useState(0);
  const [error, setError] = useState<string>();

  // Recording: count up once a second, stop by itself at 0:30
  useEffect(() => {
    if (phase !== 'recording') return;
    const t = window.setInterval(() => {
      setSeconds((s) => {
        if (s + 1 >= MAX_SOUND) setPhase('recorded');
        return Math.min(MAX_SOUND, s + 1);
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [phase]);

  // Playing back: count up to the length, then stop
  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => {
      setPlayed((p) => {
        if (p + 1 >= seconds) setPlaying(false);
        return Math.min(seconds, p + 1);
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [playing, seconds]);

  const start = () => {
    setSeconds(0);
    setPlayed(0);
    setPlaying(false);
    setError(undefined);
    setPhase('recording');
  };
  const stop = () => {
    setError(undefined);
    setSeconds((s) => Math.max(1, s));
    setPhase('recorded');
  };

  return (
    <FormDialog
      title="Record a sound"
      description="Hold your phone near the noise. Up to 30 seconds."
      fields={[]}
      values={{}}
      submitLabel="Add sound"
      countsAsEdit={false}
      beforeSave={() => {
        if (phase === 'recorded') return true;
        setError(phase === 'recording' ? 'Stop the recording first.' : 'Record a sound first.');
        return false;
      }}
      onSave={() => onSave({ seconds })}
      onCancel={onCancel}
      after={<ErrorLine>{error}</ErrorLine>}
    >
      <div className={`hc-media-sound hc-media-sound--${phase}`}>
        <p className="hc-h2 hc-media-sound__time" aria-live="polite">
          {phase === 'recorded' && playing ? `${clock(played)} / ${clock(seconds)}` : clock(seconds)}
          {phase === 'recording' && <span className="hc-medium hc-muted"> / {clock(MAX_SOUND)}</span>}
        </p>
        <div className={`hc-media-sound__bars${phase === 'recording' || playing ? ' hc-media-sound__bars--live' : ''}`} aria-hidden>
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} style={{ animationDelay: `${(i % 4) * 120}ms` }} />
          ))}
        </div>
        <p className="hc-small hc-muted">
          {phase === 'ready' ? 'Tap Record when the noise starts.' : phase === 'recording' ? 'Recording…' : 'Recorded. Play it back or record again.'}
        </p>
        {phase === 'recorded' ? (
          <div className="hc-media-sound__actions">
            <Button
              variant="secondary"
              size="small"
              onClick={() => {
                if (playing) setPlaying(false);
                else {
                  setPlayed(0);
                  setPlaying(true);
                }
              }}
            >
              {playing ? 'Pause' : 'Play'}
            </Button>
            <Button variant="secondary" size="small" onClick={start}>
              Record again
            </Button>
          </div>
        ) : (
          <button
            type="button"
            className={`hc-media-sound__record${phase === 'recording' ? ' hc-media-sound__record--stop' : ''}`}
            onClick={phase === 'recording' ? stop : start}
          >
            <span className="hc-media-sound__dot" aria-hidden />
            <span className="hc-small hc-media-sound__label">{phase === 'recording' ? 'Stop' : 'Record'}</span>
          </button>
        )}
      </div>
    </FormDialog>
  );
}

/* ---------------- What was added, on the card ---------------- */
export function MediaAttachments({
  photos,
  video,
  sound,
  onRemove,
}: {
  photos: MediaPhoto[];
  video?: MediaVideo;
  sound?: MediaSound;
  onRemove: (kind: MediaKind) => void;
}) {
  const rows: { kind: MediaKind; label: string; meta: string; thumb?: string }[] = [];
  if (photos.length)
    rows.push({
      kind: 'photo',
      label: `${plural(photos.length, 'photo')}`,
      meta: photos.map((p) => p.name).join(', '),
      thumb: photos.find((p) => p.url)?.url,
    });
  if (video) rows.push({ kind: 'video', label: video.seconds !== undefined ? `Video · ${clock(video.seconds)}` : 'Video', meta: `${video.name} · ${video.size}` });
  if (sound) rows.push({ kind: 'sound', label: `Sound · ${clock(sound.seconds)}`, meta: 'Recorded just now' });
  if (!rows.length) return null;
  return (
    <ul className="hc-media-list" aria-label="Added to this project">
      {rows.map((r) => (
        <li key={r.kind} className="hc-media-list__row">
          <span className="hc-media-list__icon" aria-hidden>
            {r.thumb ? <img src={r.thumb} alt="" /> : <MediaGlyph kind={r.kind} />}
          </span>
          <span className="hc-media-list__text">
            <span className="hc-medium-semibold">{r.label}</span>
            <span className="hc-small hc-muted hc-media-list__meta">{r.meta}</span>
          </span>
          <Button variant="secondary" size="tiny" onClick={() => onRemove(r.kind)} aria-label={`Remove ${r.label}`}>
            Remove
          </Button>
        </li>
      ))}
    </ul>
  );
}
