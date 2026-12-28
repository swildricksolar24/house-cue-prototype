import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { RequiredMark } from '../../../components/Input/Input';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Icon } from '../../../components/Icon/Icon';
import { loadJobMedia, saveJobMedia } from '../../prototype/jobMedia';
import { getOwnerJobs, type OwnerJob } from '../../prototype/ownerJobs';
import { categoryForWords } from './_finding-pros';
import { useKindChips } from './_kind-chips';
import { MediaAttachments, PhotoDialog, SoundDialog, VideoDialog, type MediaKind, type MediaPhoto, type MediaSound, type MediaVideo } from './_media-dialogs';
import { LinkPicker, LinkRows } from './_task-link-picker';
import { readLinks, writeLinks } from './_task-smart';
import { linkKey, linkPlace, type TaskLink } from './_tasks';
import { OTHER_KIND as OTHER, ownKinds, WORK_KINDS } from './_work-kinds';
import './_request-quotes.css';

/**
 * Review change (Add Project asks about the job too): the fields that say what a job is, the same on Request Quotes
 * (_request-quotes.tsx) and Add Project (_add-project-dialog.tsx): the kinds of work, with one suggested from the words;
 * photos, a video and a sound; and what it's linked to. Each keeps its value as text in the form's values.
 */
type V = Record<string, string>;
export type Media = { photos: MediaPhoto[]; video?: MediaVideo; sound?: MediaSound };

/** A comma list in the form's values */
export const readList = (v?: string) => (v ? v.split(',') : []);

/** The kinds of work picked, with Other's in your own words */
export const kindsIn = (v: V) => {
  const on = readList(v.category);
  return [...new Set([...on.filter((k) => k !== OTHER), ...(on.includes(OTHER) ? ownKinds(v.ownKind) : [])])];
};
/** The suggested kind of work follows the words, and goes with them; yours stay as they are */
export function suggestKind(v: V, set: ((k: string, x: string) => void) | undefined, words: string) {
  const mine = readList(v.category).filter((k) => !readList(v.autoKind).includes(k));
  // Erased and started again: one you took off can be suggested again
  const off = words.trim() ? readList(v.kindOff) : [];
  const found = categoryForWords(words);
  const auto = found && !mine.includes(found) && !off.includes(found) ? [found] : [];
  set?.('category', [...auto, ...mine].join(','));
  set?.('autoKind', auto.join(','));
  set?.('kindOff', off.join(','));
}

export const readMedia = (v?: string): Media => {
  try {
    const m = JSON.parse(v || '{}') as Partial<Media>;
    return { photos: m.photos ?? [], video: m.video, sound: m.sound };
  } catch {
    return { photos: [] };
  }
};
export const hasMedia = (m: Media) => m.photos.length > 0 || !!m.video || !!m.sound;
/** As the saved job keeps it: the files themselves go to this browser's own store (keepMedia) */
export const jobMediaOf = (m: Media): Pick<OwnerJob, 'photos' | 'video' | 'sound'> => ({
  photos: m.photos.map((p) => ({ name: p.name, file: !!p.url })),
  video: m.video && { name: m.video.name, seconds: m.video.seconds, size: m.video.size, file: !!m.video.url },
  sound: m.sound,
});
export function keepMedia(jobId: string, m: Media) {
  const files: Record<string, string> = {};
  m.photos.forEach((p, i) => p.url && (files[`photo-${i}`] = p.url));
  if (m.video?.url) files.video = m.video.url;
  void saveJobMedia(jobId, files, getOwnerJobs().map((x) => x.id));
}
/** The links picked, whole */
export const linksOf = (value: string | undefined, options: TaskLink[]) => readLinks(value).map((k) => options.find((l) => linkKey(l) === k)).filter((l): l is TaskLink => !!l);

/* ---------- the kind of work ---------- */

/**
 * As many as it needs. A suggested one has a sparkle and its own colour; yours have a tick. Tapping a suggested one takes it
 * off, and it stays off while you type
 */
export function KindChips({ v, value, onChange, set, error, required }: { required?: boolean; v: V; value: string; onChange: (x: string) => void; set: (k: string, x: string) => void; error?: string }) {
  const on = readList(value);
  const auto = readList(v.autoKind);
  const { shown, keep, more } = useKindChips(WORK_KINDS, on);
  const toggle = (k: string) => {
    keep(k);
    onChange((on.includes(k) ? on.filter((x) => x !== k) : [...on, k]).join(','));
    if (auto.includes(k)) (set('autoKind', auto.filter((x) => x !== k).join(',')), set('kindOff', [...readList(v.kindOff), k].join(',')));
    set('vendors', '');
  };
  return (
    <div className="hc-task-field">
      <span className="hc-input__label">
        Kind of Work
        {required && <RequiredMark />}
      </span>
      <ChipGroup role="group" aria-label="Kind of work, one or more" aria-invalid={!!error || undefined} tabIndex={error ? -1 : undefined} className="hc-task-chips">
        {shown.map((c) => {
          const suggested = auto.includes(c);
          return (
            <Chip key={c} size="small" aria-pressed={on.includes(c)} selected={on.includes(c)} aria-label={suggested ? `${c}, suggested` : c} className={`hc-task-chip-lead${suggested ? ' hc-rq-suggested' : ''}`} onClick={() => toggle(c)}>
              {on.includes(c) && <Icon name={suggested ? 'sparkle' : 'check'} size={16} />}
              {c}
            </Chip>
          );
        })}
        {more}
      </ChipGroup>
      {error ? (
        <p className="hc-small hc-task-field__error" role="alert">
          {error}
        </p>
      ) : (
        <p className="hc-small hc-muted" aria-live="polite">
          {auto.length ? (
            <>
              <span className="hc-rq-suggested-key">
                <Icon name="sparkle" size={16} /> Suggested
              </span>{' '}
              from what you wrote. Add any others it needs, or tap it to take it off.
            </>
          ) : on.length ? (
            'Pick as many as it needs.'
          ) : (
            'Suggested as you type. Pick as many as it needs.'
          )}
        </p>
      )}
    </div>
  );
}

/* ---------- photos, video and sound ---------- */

export function MediaField({ value, onChange, jobId, label = 'Show or Tell Them' }: { value: string; onChange: (v: string) => void; jobId?: string; label?: string }) {
  const media = readMedia(value);
  const latest = useRef(media);
  latest.current = media;
  const [open, setOpen] = useState<MediaKind | null>(null);
  const set = (patch: Partial<Media>) => (onChange(JSON.stringify({ ...latest.current, ...patch })), setOpen(null));
  // A saved request's photo and video files come from this browser's own store (prototype/jobMedia.ts)
  useEffect(() => {
    if (!jobId) return;
    let live = true;
    void loadJobMedia(jobId).then((files) => {
      if (!live || !Object.keys(files).length) return;
      const m = latest.current;
      onChange(JSON.stringify({ ...m, photos: m.photos.map((p) => (p.url || !p.id.startsWith('saved-') ? p : { ...p, url: files[`photo-${p.id.slice(6)}`] })), video: m.video && { ...m.video, url: m.video.url ?? files.video } }));
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId]);
  const close = () => setOpen(null);
  return (
    <div className="hc-task-field">
      <span className="hc-input__label">{label}</span>
      <div className="hc-rq-media">
        {(
          [
            ['photo', media.photos.length ? 'Change Photos' : 'Add Photos'],
            ['video', media.video ? 'Change Video' : 'Add Video'],
            ['sound', media.sound ? 'Change Sound' : 'Record Sound'],
          ] as [MediaKind, string][]
        ).map(([kind, label]) => (
          <Button key={kind} variant="secondary" size="small" onClick={() => setOpen(kind)}>
            {label}
          </Button>
        ))}
      </div>
      <MediaAttachments photos={media.photos} video={media.video} sound={media.sound} onRemove={(k) => set(k === 'photo' ? { photos: [] } : k === 'video' ? { video: undefined } : { sound: undefined })} />
      {open === 'photo' && <PhotoDialog photos={media.photos} onSave={(photos) => set({ photos })} onCancel={close} />}
      {open === 'video' && <VideoDialog video={media.video} onSave={(video) => set({ video })} onCancel={close} />}
      {open === 'sound' && <SoundDialog sound={media.sound} onSave={(sound) => set({ sound })} onCancel={close} />}
    </div>
  );
}

/* ---------- links ---------- */

/**
 * Review change (rooms): Linked To, the same field on Add Task, Edit Task, Request Quotes, Add Project and Edit Project: the
 * same list, the same rows, and an appliance or room named in the words is offered under it.
 */
export function LinksField({ value, onChange, options, words, label = 'Links', add: addWords, open, onOpenChange, children }: { value: string; onChange: (v: string) => void; options: TaskLink[]; /** What's written so far: an appliance or room named in it is offered */ words: string; label?: string; /** The button's words, in place of Add Link */ add?: string; /** Opened by a button of the form's own */ open?: boolean; onOpenChange?: (open: boolean) => void; /** Under the links (a task's notes on them) */ children?: ReactNode }) {
  const keys = readLinks(value);
  const chosen = keys.map((k) => options.find((o) => linkKey(o) === k)).filter((l): l is TaskLink => !!l);
  // Whole words only: "dishwasher" isn't the Washer
  const plain = (s: string) => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
  const text = plain(words);
  const apps = options.filter((o) => o.kind === 'Appliance' && o.title.length > 3 && text.includes(plain(o.title)));
  // A room named on its own: not in an appliance's name ("Garage Door Opener"), nor where a linked appliance already is
  const rest = apps.reduce((t, a) => t.split(plain(a.title)).join(' '), text).replace(/garage doors?/g, ' ');
  const rooms = options.filter((o) => o.kind === 'Room' && o.title.length > 3 && plain(rest).includes(plain(o.title)) && !chosen.some((c) => linkPlace(c)?.toLowerCase() === o.title.toLowerCase()));
  const named = [...apps, ...rooms].filter((o) => !keys.includes(linkKey(o))).slice(0, 3);
  const add = (l: TaskLink) => onChange(writeLinks([...keys, linkKey(l)]));
  return (
    <div className="hc-task-links">
      <LinkPicker
        inline
        add={addWords}
        open={open}
        onOpenChange={onOpenChange}
        title={<span className="hc-input__label">{label}{chosen.length > 0 && !label.endsWith(')') && ` (${chosen.length})`}</span>}
        options={options}
        chosen={keys}
        onToggle={(l, on) => (on ? add(l) : onChange(writeLinks(keys.filter((k) => k !== linkKey(l)))))}
      />
      <LinkRows links={chosen} onRemove={(l) => onChange(writeLinks(keys.filter((k) => k !== linkKey(l))))} />
      {named.length > 0 && (
        <ChipGroup aria-label="Suggested links" className="hc-task-chips">
          {named.map((l) => (
            <Chip key={linkKey(l)} size="small" className="hc-task-detail-chip" onClick={() => add(l)}>
              <Icon name="plus" size={16} />
              Link Your {l.title}
            </Chip>
          ))}
        </ChipGroup>
      )}
      {children}
    </div>
  );
}
