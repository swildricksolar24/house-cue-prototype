import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { ComboBox } from '../../../components/ComboBox/ComboBox';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { loadDocFile } from '../../prototype/docFiles';
import { useNewUser } from '../../prototype/newUser';
import { FormDialog } from '../../shells/EditDialog';
import { DocPage, FilePreview, pageCount, type DocView, type Kept } from './_document-dialog';
import {
  guideDocs,
  linkInfo,
  lookUpTitle,
  pullTranscript,
  opensOutside,
  outsideUrl,
  playerUrl,
  readTime,
  readTranscript,
  timeText,
  transcriptText,
  useTaskGuides,
  videoPicture,
  type GuideDoc,
  type StepSpot,
  type TaskGuide,
} from './_guide-data';
import { readLink } from './_task-attachments';
import './_task-guides.css';

/**
 * Review change (task page): Guides, the videos and manuals that show how a task is done, at the top of its Steps; each
 * step can point to a moment in a video or a page of a manual ("▶ Watch 2:15", "Manual p. 14"). A YouTube or Vimeo video
 * plays in a pop-up beside its transcript (searchable; a line jumps the video there); a manual opens at its page; any
 * other web page or a PDF on the web opens in a new tab. Add Guide takes a web link (its title looked up for YouTube and
 * Vimeo) or one of the property's documents, with a transcript you paste; Edit replaces or removes one. Data:
 * _guide-data.ts. Not a screen.
 */

type Viewing = { guide: TaskGuide; at?: number; step?: number };

export function useGuides(taskId: string, itemId: string | undefined, steps: string[]) {
  const g = useTaskGuides(taskId);
  const [view, setView] = useState<Viewing | null>(null);
  const [editing, setEditing] = useState<TaskGuide | 'new' | null>(null);
  const [linking, setLinking] = useState<number | null>(null);

  const open = (guide: TaskGuide, at?: number, step?: number) => {
    if (opensOutside(guide)) window.open(outsideUrl(guide, at), '_blank', 'noopener');
    else setView({ guide, at, step });
  };

  const section = <GuidesRow guides={g.guides} onOpen={(x) => open(x)} onEdit={setEditing} onAdd={() => setEditing('new')} />;
  const stepLinks = (i: number) => {
    const spots = g.spotsOf(i);
    return spots.length > 0 && <StepLinks step={i} spots={spots} onOpen={(s) => open(s.of, s.at, i)} onRemove={(s) => g.removeSpot(i, s.id)} />;
  };
  const dialogs = (
    <>
      {view && <GuideViewer {...view} onClose={() => setView(null)} onEdit={view.guide.by === 'You' ? () => (setView(null), setEditing(view.guide)) : undefined} />}
      {editing && (
        <GuideDialog
          guide={editing === 'new' ? undefined : editing}
          itemId={itemId}
          steps={steps}
          onCancel={() => setEditing(null)}
          onRemove={() => {
            if (editing !== 'new') g.remove(editing.id);
            setEditing(null);
          }}
          onSave={(next, moved) => {
            if (editing === 'new') g.add(next);
            else g.update({ ...next, id: editing.id }, moved);
            setEditing(null);
          }}
        />
      )}
      {linking != null && (
        <StepLinkDialog
          step={linking}
          text={steps[linking] ?? ''}
          guides={g.guides}
          onCancel={() => setLinking(null)}
          onSave={(spot) => {
            g.setSpot(linking, spot);
            setLinking(null);
          }}
        />
      )}
    </>
  );
  return { section, stepLinks, linkStep: g.guides.length > 0 ? (i: number) => setLinking(i) : undefined, dialogs };
}

/* ---------- the row of guides ---------- */

const KIND_ICON: Record<TaskGuide['kind'], IconName> = { video: 'play', manual: 'document', page: 'link' };

function metaLine(x: TaskGuide) {
  const what =
    x.kind === 'video'
      ? [x.site === 'HouseCue' ? 'HouseCue video' : `${x.site} video`, x.transcript && (x.transcript.kind === 'summary' ? 'Key moments' : 'Transcript')]
      : x.kind === 'manual'
        ? [x.url ? `Manual · ${x.site}` : 'Manual · your documents', x.url && 'Opens in a new tab']
        : [x.site, 'Opens in a new tab'];
  return [...what, x.by === 'You' && 'Added by you'].filter(Boolean).join(' · ');
}

function GuidesRow({ guides, onOpen, onEdit, onAdd }: { guides: TaskGuide[]; onOpen: (g: TaskGuide) => void; onEdit: (g: TaskGuide) => void; onAdd: () => void }) {
  return (
    <section className="hc-guides" aria-labelledby="hc-guides-title">
      <div className="hc-guides__head">
        <h3 id="hc-guides-title" className="hc-medium-semibold">
          Guides{guides.length > 0 && <span className="hc-muted"> ({guides.length})</span>}
        </h3>
        <Button variant="secondary" size="small" leadingIcon="plus" onClick={onAdd}>
          Add Guide
        </Button>
      </div>
      {guides.length === 0 ? (
        <p className="hc-small hc-muted">Add a video or manual that shows how it’s done: a YouTube link, a web page or one of your documents.</p>
      ) : (
        <ul className="hc-guides__list">
          {guides.map((x) => {
            const pic = x.kind === 'video' ? videoPicture(x) : undefined;
            return (
              <li key={x.id} className="hc-guide">
                <button type="button" className="hc-guide__open hc-focus-ring" onClick={() => onOpen(x)} aria-label={`${opensOutside(x) ? 'Open' : x.kind === 'video' ? 'Watch' : 'Read'} ${x.title}${opensOutside(x) ? ' (new tab)' : ''}`}>
                  <span className={`hc-guide__pic hc-guide__pic--${x.kind}`} aria-hidden>
                    {pic ? <img src={pic} alt="" /> : <Icon name={KIND_ICON[x.kind]} size={x.kind === 'video' ? 28 : 24} />}
                    {x.length != null && <span className="hc-guide__len">{timeText(x.length)}</span>}
                  </span>
                  <span className="hc-guide__text">
                    <span className="hc-medium-semibold hc-guide__title">
                      {x.title}
                      {opensOutside(x) && ' ↗'}
                    </span>
                    <span className="hc-small hc-muted">{metaLine(x)}</span>
                  </span>
                </button>
                <button type="button" className="hc-guide__edit hc-focus-ring" aria-label={`Edit ${x.title}`} title="Edit or remove" onClick={() => onEdit(x)}>
                  <Icon name="edit" size={16} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ---------- a step's links into the guides ---------- */

const spotLabel = (s: StepSpot & { of: TaskGuide }) =>
  s.of.kind === 'video' ? `Watch${s.at != null ? ` ${timeText(s.at)}` : ''}` : s.of.kind === 'manual' ? `Manual${s.at ? ` p. ${s.at}` : ''}` : 'Open Page';

function StepLinks({ step, spots, onOpen, onRemove }: { step: number; spots: (StepSpot & { of: TaskGuide })[]; onOpen: (s: StepSpot & { of: TaskGuide }) => void; onRemove: (s: StepSpot) => void }) {
  return (
    <ul className="hc-step-links" aria-label={`Guides for step ${step + 1}`}>
      {spots.map((s) => {
        const where = `${s.of.title}${s.at ? (s.of.kind === 'video' ? ` at ${timeText(s.at)}` : `, page ${s.at}`) : ''}`;
        return (
          <li key={s.id} className="hc-step-link">
            <button type="button" className="hc-step-link__go hc-focus-ring" title={where} aria-label={`${spotLabel(s)}: ${where}`} onClick={() => onOpen(s)}>
              <Icon name={KIND_ICON[s.of.kind]} size={16} />
              {spotLabel(s)}
            </button>
            <button type="button" className="hc-step-link__x hc-focus-ring" aria-label={`Remove the link to ${where} from step ${step + 1}`} title="Remove this link" onClick={() => onRemove(s)}>
              <Icon name="close-small" size={16} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/* ---------- watching or reading one ---------- */

function GuideViewer({ guide, at, step, onClose, onEdit }: Viewing & { onClose: () => void; onEdit?: () => void }) {
  const where = [step != null && `Step ${step + 1}`, metaLine(guide)].filter(Boolean).join(' · ');
  return (
    <FormDialog
      title={guide.title}
      description={where}
      width="xwide"
      fields={[]}
      values={{}}
      countsAsEdit={false}
      submitLabel="Done"
      cancelLabel={null}
      extraAction={onEdit && { label: 'Edit Guide', variant: 'secondary', onClick: onEdit }}
      onSave={onClose}
      onCancel={onClose}
    >
      {guide.kind === 'video' ? <VideoView guide={guide} at={at ?? 0} /> : <ManualView guide={guide} page={at ?? 1} />}
    </FormDialog>
  );
}

const TRANSCRIPT_HEAD: Record<NonNullable<TaskGuide['transcript']>['kind'], { title: string; note: string }> = {
  full: { title: 'Transcript', note: 'Tap a line to jump there.' },
  summary: { title: 'Key Moments', note: 'HouseCue’s summary. The video’s own words belong to its creator.' },
  captions: { title: 'Transcript', note: 'From the video’s captions. Tap a line to jump there.' },
  yours: { title: 'Your Transcript', note: 'Edited by you, kept with this task.' },
};

function VideoView({ guide, at }: { guide: TaskGuide; at: number }) {
  const embed = guide.url ? playerUrl(guide.url, 0, false) : null;
  // The site's player starts again at a moment chosen in the transcript; the sample player just moves
  const [start, setStart] = useState({ at, n: 0 });
  const [time, setTime] = useState(at);
  const [playing, setPlaying] = useState(false);
  const [query, setQuery] = useState('');
  const list = useRef<HTMLOListElement>(null);
  const length = guide.length ?? Math.max(60, ...(guide.transcript?.lines.map((l) => (l.at ?? 0) + 30) ?? [0]));
  const now = embed ? start.at : time;

  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => setTime((x) => Math.min(length, x + 1)), 1000);
    return () => window.clearInterval(t);
  }, [playing, length]);
  useEffect(() => {
    if (time >= length) setPlaying(false);
  }, [time, length]);

  const lines = guide.transcript?.lines ?? [];
  const timed = lines.filter((l) => l.at != null);
  const active = timed.length ? [...timed].reverse().find((l) => (l.at ?? 0) <= now) : undefined;
  const q = query.trim().toLowerCase();
  const shown = q ? lines.filter((l) => l.text.toLowerCase().includes(q)) : lines;
  // The line being said stays in sight in the transcript
  useEffect(() => {
    const el = list.current?.querySelector<HTMLElement>('.is-now');
    if (el && list.current) list.current.scrollTop = el.offsetTop - list.current.offsetTop - 8;
  }, [active]);

  const jump = (s: number) => {
    if (embed) setStart((x) => ({ at: s, n: x.n + 1 }));
    else (setTime(s), setPlaying(true));
  };
  const head = guide.transcript && TRANSCRIPT_HEAD[guide.transcript.kind];

  return (
    <div className="hc-guide-view">
      <div className="hc-guide-view__main">
        {embed ? (
          <div className="hc-guide-player">
            <iframe
              key={start.n}
              className="hc-guide-player__frame"
              src={playerUrl(guide.url!, start.at, start.n > 0)!}
              title={guide.title}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        ) : (
          <SamplePlayer title={guide.title} time={time} length={length} playing={playing} onToggle={() => setPlaying((p) => (time >= length ? (setTime(0), true) : !p))} onSeek={setTime} />
        )}
        <div className="hc-guide-view__under">
          {guide.url ? (
            <Button variant="link" onClick={() => window.open(outsideUrl(guide, now), '_blank', 'noopener')}>
              Watch on {guide.site} ↗
            </Button>
          ) : (
            <p className="hc-small hc-muted">Sample video. In HouseCue it plays here{guide.site !== 'HouseCue' ? `, from ${guide.site}` : ''}.</p>
          )}
        </div>
      </div>
      <section className="hc-guide-view__side" aria-label={head?.title ?? 'Transcript'}>
        {head ? (
          <>
            <div>
              <h3 className="hc-medium-semibold">{head.title}</h3>
              <p className="hc-small hc-muted">{head.note}</p>
            </div>
            {lines.length > 4 && <Input type="search" label="Search the transcript" hideLabel placeholder="Search the transcript" value={query} onValueChange={setQuery} />}
            {shown.length === 0 ? (
              <p className="hc-small hc-muted">No lines with “{query.trim()}”.</p>
            ) : (
              <ol ref={list} className="hc-transcript">
                {shown.map((l, n) => (
                  <li key={`${l.at ?? 'x'}-${n}`} className={l === active ? 'is-now' : undefined}>
                    {l.at != null ? (
                      <button type="button" className="hc-transcript__line hc-focus-ring" aria-current={l === active || undefined} onClick={() => jump(l.at!)}>
                        <span className="hc-transcript__at">{timeText(l.at)}</span>
                        <span>{mark(l.text, q)}</span>
                      </button>
                    ) : (
                      <p className="hc-transcript__line hc-transcript__line--plain">{mark(l.text, q)}</p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </>
        ) : (
          <>
            <h3 className="hc-medium-semibold">Transcript</h3>
            <p className="hc-small hc-muted">No transcript for this video.{guide.by === 'You' ? ' Paste one in Edit Guide to search it and jump to a line.' : ''}</p>
          </>
        )}
      </section>
    </div>
  );
}

/** The search's words marked in a line */
function mark(text: string, q: string): ReactNode {
  if (!q) return text;
  const i = text.toLowerCase().indexOf(q);
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

/** Stands in for a sample video's player (they have no address): play, pause and move through it */
function SamplePlayer({ title, time, length, playing, onToggle, onSeek }: { title: string; time: number; length: number; playing: boolean; onToggle: () => void; onSeek: (s: number) => void }) {
  return (
    <div className="hc-guide-player hc-guide-player--sample">
      <button type="button" className="hc-guide-player__screen" aria-label={playing ? 'Pause' : 'Play'} onClick={onToggle}>
        {!playing && (
          <span className="hc-guide-player__big" aria-hidden>
            <Icon name="play" size={28} />
          </span>
        )}
        <span className="hc-guide-player__title">{title}</span>
      </button>
      <div className="hc-guide-player__bar">
        <button type="button" className="hc-guide-player__btn" onClick={onToggle}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <input type="range" min={0} max={length} step={1} value={time} aria-label="Position in the video" aria-valuetext={timeText(time)} onChange={(e) => onSeek(Number(e.target.value))} />
        <span className="hc-guide-player__time">
          {timeText(time)} / {timeText(length)}
        </span>
      </div>
    </div>
  );
}

function ManualView({ guide, page: first }: { guide: TaskGuide; page: number }) {
  const doc: DocView = { id: guide.docId ?? `guide-${guide.id}`, title: guide.title, tag: 'Manual', tone: 'info', for: '', meta: '' };
  const [file, setFile] = useState<Kept | null>(null);
  useEffect(() => {
    let live = true;
    if (guide.docId) void loadDocFile(guide.docId).then((f) => live && setFile(f));
    return () => {
      live = false;
    };
  }, [guide.docId]);
  const total = file ? 1 : pageCount(doc);
  const [page, setPage] = useState(Math.min(Math.max(1, first), total));
  return (
    <div className="hc-doc-reader">
      {!file && (
        <div className="hc-doc-reader__bar">
          <div className="hc-doc-reader__group">
            <Button variant="secondary" size="small" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            <span className="hc-small" aria-live="polite">
              Page {page} of {total}
            </span>
            <Button variant="secondary" size="small" disabled={page >= total} onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}
      <div className="hc-doc-reader__view">
        <div className="hc-doc-reader__zoom hc-guide-manual">{file ? <FilePreview file={file} large /> : <DocPage doc={doc} page={page} large />}</div>
      </div>
    </div>
  );
}

/* ---------- Add Guide and Edit Guide ---------- */

const linkStatus = (href: string, looking: boolean) => {
  const i = linkInfo(href);
  if (i.kind === 'video') return `${i.site} video · plays here${looking ? ' · looking up its title…' : ''}`;
  return i.kind === 'manual' ? `PDF on ${i.site} · opens in a new tab` : `Web page on ${i.site} · opens in a new tab`;
};

/** The link, its kind under it; a YouTube or Vimeo video's title is filled in from the site (unless you typed one) */
function LinkField({ value, onChange, values, set, error }: { value: string; onChange: (v: string) => void; values: Record<string, string>; set: (k: string, v: string) => void; error?: string }) {
  const href = readLink(value);
  const [looking, setLooking] = useState(false);
  const isVideo = !!href && linkInfo(href).kind === 'video';
  const canFill = !values.title || values.titleAuto === '1';
  useEffect(() => {
    if (!href || !isVideo || !canFill) return;
    const stop = new AbortController();
    setLooking(true);
    void lookUpTitle(href, stop.signal).then((t) => {
      if (stop.signal.aborted) return;
      setLooking(false);
      if (t) (set('title', t), set('titleAuto', '1'));
    });
    return () => (stop.abort(), setLooking(false));
    // only when the link changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [href]);
  return (
    <Input
      label="Link"
      required
      placeholder="Paste a YouTube, Vimeo or web link"
      value={value}
      onValueChange={onChange}
      error={error}
      helper={href ? linkStatus(href, looking) : 'A video plays here; a manual or web page opens in a new tab.'}
    />
  );
}

/**
 * Review change: the transcript fills itself in from the video's captions when a video link is added (and again if the
 * link changes, unless you've written your own); you can still edit it
 */
function TranscriptField({ value, onChange, values, set, steps, helper }: { value: string; onChange: (v: string) => void; values: Record<string, string>; set: (k: string, v: string) => void; steps: string[]; helper: string }) {
  const href = readLink(values.link ?? '');
  const [pulling, setPulling] = useState(false);
  const [none, setNone] = useState(false);
  const site = href ? linkInfo(href).site : '';
  useEffect(() => {
    if (!href || linkInfo(href).kind !== 'video') return;
    // kept: one already pulled for this link, or one you wrote yourself
    if (value && (values.transcriptLink === href || values.transcriptAuto !== '1')) return;
    const stop = new AbortController();
    setPulling(true);
    setNone(false);
    void pullTranscript(href, values.title ?? '', steps, stop.signal).then((lines) => {
      if (stop.signal.aborted) return;
      setPulling(false);
      if (!lines?.length) return setNone(true);
      onChange(transcriptText(lines));
      set('transcriptAuto', '1');
      set('transcriptLink', href);
    });
    return () => (stop.abort(), setPulling(false));
    // only when the link changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [href]);
  return (
    <Input
      type="multiline"
      rows={5}
      label="Transcript"
      placeholder={pulling ? `Getting the transcript from ${site}…` : '0:00 What you’ll need\n2:15 Brush out the hose'}
      value={value}
      disabled={pulling}
      onValueChange={(t) => (onChange(t), set('transcriptAuto', ''))}
      helper={
        pulling
          ? `Getting the transcript from ${site}…`
          : none
            ? `${site} has no transcript for this video. Paste one if you have it.`
            : value && values.transcriptAuto === '1'
              ? `From ${site}’s captions. Each line jumps the video there; edit it if you like.`
              : helper
      }
    />
  );
}

const GUIDE_FROM = [
  { value: 'link', label: 'Web Link' },
  { value: 'doc', label: 'Your Documents' },
];

function GuideDialog({ guide, itemId, steps, onSave, onRemove, onCancel }: { guide?: TaskGuide; itemId?: string; steps: string[]; onSave: (g: Omit<TaskGuide, 'id'>, moved: boolean) => void; onRemove: () => void; onCancel: () => void }) {
  const fresh = useNewUser() === 'homeowner';
  const docs = guideDocs(fresh, itemId);
  const fromDocs = !!guide && guide.kind === 'manual' && !guide.url;
  const docOf = (g?: TaskGuide) => (g?.docId ? g.docId : g ? (docs.find((d) => d.title === g.title)?.value ?? '') : '');
  const pickFromLinks = !guide || !fromDocs;
  const values = {
    from: pickFromLinks ? 'link' : 'doc',
    link: guide?.url ?? '',
    title: guide && pickFromLinks ? guide.title : '',
    titleAuto: '',
    doc: fromDocs ? docOf(guide) : '',
    transcript: guide?.transcript?.kind === 'yours' || guide?.transcript?.kind === 'captions' ? transcriptText(guide.transcript.lines) : '',
    transcriptAuto: guide?.transcript?.kind === 'captions' ? '1' : '',
    transcriptLink: guide?.url ?? '',
  };
  const isVideoLink = (v: Record<string, string>) => v.from === 'link' && (() => {
    const href = readLink(v.link ?? '');
    return href ? linkInfo(href).kind === 'video' : !v.link;
  })();
  const ownTranscript = guide?.transcript && guide.transcript.kind !== 'yours';

  const save = (v: Record<string, string>) => {
    if (v.from === 'doc') {
      const d = docs.find((x) => x.value === v.doc) as GuideDoc;
      const moved = !guide || docOf(guide) !== d.value;
      return onSave({ kind: 'manual', title: d.title, site: d.url ? linkInfo(d.url).site : 'Your documents', url: d.url, docId: d.docId, by: moved ? 'You' : guide.by }, moved);
    }
    const href = readLink(v.link)!;
    const i = linkInfo(href);
    const moved = !guide || guide.url !== href;
    const pasted = v.transcript ? readTranscript(v.transcript) : [];
    const transcript =
      i.kind !== 'video' ? undefined : pasted.length ? { kind: v.transcriptAuto === '1' ? ('captions' as const) : ('yours' as const), lines: pasted } : moved ? undefined : guide.transcript?.kind === 'yours' ? undefined : guide.transcript;
    onSave({ kind: i.kind, title: v.title, site: i.site, url: href, length: moved ? undefined : guide.length, transcript, by: moved ? 'You' : guide.by }, moved);
  };

  return (
    <FormDialog
      title={guide ? 'Edit Guide' : 'Add Guide'}
      description={guide?.by === 'HouseCue' ? 'HouseCue picked this one. Replace it with your own, or remove it.' : 'A video or manual that shows how it’s done.'}
      width="wide"
      values={values}
      submitLabel={guide ? 'Save' : 'Add Guide'}
      extraAction={guide && { label: 'Remove', variant: 'destructive', onClick: onRemove }}
      fields={[
        {
          key: 'from',
          label: 'From',
          field: {
            kind: 'custom',
            render: (value, onChange) => (
              <ChipGroup role="radiogroup" aria-label="Add from">
                {GUIDE_FROM.map((o) => (
                  <Chip key={o.value} role="radio" aria-checked={value === o.value} selected={value === o.value} onClick={() => onChange(o.value)}>
                    {o.label}
                  </Chip>
                ))}
              </ChipGroup>
            ),
          },
        },
        {
          key: 'link',
          label: 'Link',
          showIf: (v) => v.from === 'link',
          missingText: 'Paste a link to a video, manual or web page.',
          validate: (v) => (readLink(v) ? undefined : 'Enter a web address, like youtube.com/watch?v=…'),
          field: { kind: 'custom', render: (value, onChange, v, error, set) => <LinkField value={value} onChange={onChange} values={v} set={set!} error={error} /> },
        },
        {
          key: 'title',
          label: 'Title',
          showIf: (v) => v.from === 'link',
          missingText: 'Enter a title.',
          field: {
            kind: 'custom',
            render: (value, onChange, _v, error, set) => (
              <Input label="Title" required placeholder="What it shows, like How to Clean a Dryer Vent" value={value} error={error} onValueChange={(t) => (onChange(t), set?.('titleAuto', ''))} />
            ),
          },
        },
        {
          key: 'doc',
          label: 'Document',
          showIf: (v) => v.from === 'doc',
          missingText: 'Choose a document.',
          field: {
            kind: 'custom',
            render: (value, onChange, _v, error) => (
              <ComboBox
                label="Document"
                required
                inline
                options={docs.map((d) => ({ value: d.value, label: d.title, detail: d.detail }))}
                value={value}
                onValueChange={onChange}
                searchPlaceholder="Search your documents"
                placeholder={docs.length ? 'Choose a document' : 'No documents yet'}
                helper={docs.length ? 'A manual opens here, at the page a step points to.' : 'Add documents on the property’s Documents page.'}
                error={error}
              />
            ),
          },
        },
        {
          key: 'transcript',
          label: 'Transcript',
          optional: true,
          showIf: isVideoLink,
          field: {
            kind: 'custom',
            render: (value, onChange, v, _e, set) => (
              <TranscriptField
                value={value}
                onChange={onChange}
                values={v}
                set={set!}
                steps={steps}
                helper={ownTranscript ? `Optional. Paste your own to use it instead of ${guide!.transcript!.kind === 'summary' ? 'HouseCue’s key moments' : 'HouseCue’s transcript'}.` : 'Optional. With times, each line jumps the video there.'}
              />
            ),
          },
        },
        // Not shown: whether the transcript came from the video's captions (the form saves only its own fields)
        { key: 'transcriptAuto', label: 'From Captions', optional: true, showIf: isVideoLink, field: { kind: 'custom', render: () => null } },
      ]}
      onSave={save}
      onCancel={onCancel}
    />
  );
}

/* ---------- a step's link to a guide ---------- */

function StepLinkDialog({ step, text, guides, onSave, onCancel }: { step: number; text: string; guides: TaskGuide[]; onSave: (s: Omit<StepSpot, 'id'>) => void; onCancel: () => void }) {
  const kindOf = (v: Record<string, string>) => guides.find((g) => g.id === v.guide)?.kind;
  const lengthOf = (id: string) => guides.find((g) => g.id === id)?.length;
  const first = guides.find((g) => g.kind === 'video') ?? guides[0];
  return (
    <FormDialog
      title="Link to a Guide"
      description={`Step ${step + 1}: ${text}`}
      values={{ guide: first.id, time: '', page: '' }}
      submitLabel="Link"
      fields={[
        {
          key: 'guide',
          label: 'Guide',
          field: {
            kind: 'custom',
            render: (value, onChange) => (
              <Select label="Guide" required options={guides.map((g) => ({ value: g.id, label: `${g.title} (${g.kind === 'video' ? 'video' : g.kind === 'manual' ? 'manual' : 'web page'})` }))} value={value} onValueChange={onChange} />
            ),
          },
        },
        {
          key: 'time',
          label: 'Starts at',
          optional: true,
          showIf: (v) => kindOf(v) === 'video',
          validate: (v) => (readTime(v) == null ? 'Enter a time like 2:15.' : undefined),
          field: { kind: 'text', placeholder: '2:15' },
          helper: 'Where in the video this step starts. Leave it empty for the start.',
        },
        {
          key: 'page',
          label: 'Page',
          optional: true,
          showIf: (v) => kindOf(v) === 'manual',
          validate: (v) => (/^\d{1,4}$/.test(v) && Number(v) > 0 ? undefined : 'Enter a page number.'),
          field: { kind: 'number', placeholder: '14' },
          helper: 'The page that covers this step.',
        },
      ]}
      onSave={(v) => {
        const kind = kindOf(v);
        const at = kind === 'video' && v.time ? readTime(v.time)! : kind === 'manual' && v.page ? Number(v.page) : undefined;
        const len = lengthOf(v.guide);
        onSave({ guide: v.guide, at: kind === 'video' && len != null && at != null ? Math.min(at, len) : at });
      }}
      onCancel={onCancel}
    />
  );
}
