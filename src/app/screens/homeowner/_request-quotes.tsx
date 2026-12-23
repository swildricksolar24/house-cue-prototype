import { Fragment, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { listJoin, plural } from '../../format';
import { useAgentPaused } from '../../prototype/agentPaused';
import { loadJobMedia, saveJobMedia } from '../../prototype/jobMedia';
import { screenPath } from '../../prototype/journeys';
import { useNewUser } from '../../prototype/newUser';
import { getOwnerJob, getOwnerJobs, QUOTE_FACTORS, saveOwnerJob, type OwnerJob } from '../../prototype/ownerJobs';
import { closeRequestQuotes, openRequestQuotes, useRequestQuotes } from '../../prototype/requestQuotes';
import { requestTitle } from '../../prototype/tenantRequests';
import { FormDialog, type FormDialogField } from '../../shells/EditDialog';
import { categoryForWords, prosForWork } from './_finding-pros';
import { favorites, PROS } from './_find-pro-views';
import { makeDetails } from './_form-details';
import { homeItemsFor } from './_items';
import { categoryOf, knownVendors } from './_known-vendors';
import { MediaAttachments, PhotoDialog, SoundDialog, VideoDialog, type MediaKind, type MediaPhoto, type MediaSound, type MediaVideo } from './_media-dialogs';
import { CategoryChips, HomeChips, PROJECT_CATEGORIES } from './_project-dialog';
import { quotePath } from './_project-parts';
import { findPlanTask } from './_saved-tasks';
import { NotesAndAttachments, readExtras } from './_task-attachments';
import { ChoiceChips, DueChips, TitleField } from './_task-fields';
import { LinkPicker, LinkRows } from './_task-link-picker';
import { readLinks, writeLinks } from './_task-smart';
import { dayLabel, iconForSystem, linkKey, taskSteps, TODAY, useLinkables, useTasks, WEEKDAYS_SHORT, type LinkKind, type TaskLink } from './_tasks';
import './_request-quotes.css';

/**
 * Review change (simpler Request Quotes): one pop-up, laid out like Add Task: what you need (name, kind of work, details,
 * photos, video, sound), what it's linked to, what matters most (your top 3, which vendors see), who gets it, when, and
 * anything more. No room or item: an appliance is linked when it's about one. Only the name and the kind of work are
 * needed, and the kind of work is worked out from the words. Save Draft keeps it under Quotes.
 *
 * Who gets it: your agent handles it (your favorites in this kind of work start ticked and it finds new vendors for the
 * rest of the quotes you want), or you do (it goes only to the vendors you tick, and the agent stays out of it).
 *
 * It opens over any page (prototype/requestQuotes.ts); a request already sent opens here too, from Edit Request.
 */

type V = Record<string, string>;
type Media = { photos: MediaPhoto[]; video?: MediaVideo; sound?: MediaSound };

type Detail = 'budget' | 'visit' | 'extras';
const details = makeDetails<Detail>([
  { key: 'budget', label: 'Budget', cleared: '' },
  { key: 'visit', label: 'Before They Visit', cleared: '' },
  { key: 'extras', label: 'Notes & Files', cleared: '' },
]);
const { isOpen, Block } = details;

const OTHER = 'Other';
const CATEGORIES = [...PROJECT_CATEGORIES, OTHER];
/** What a vendor can be shown (not other quotes or your budget) */
const LINKS: LinkKind[] = ['Appliance', 'Document', 'Project', 'Service plan', 'Task'];
/** The saved quoteWindow: 0 = 24 hours, 1 = 12, 2 = 48 */
const WINDOWS = ['24 Hours', '12 Hours', '48 Hours'];
const COUNTS = ['1', '2', '3', '4', '5'];

const readNames = (v?: string): string[] => {
  try {
    return v ? (JSON.parse(v) as string[]) : [];
  } catch {
    return [];
  }
};
const readMedia = (v?: string): Media => {
  try {
    const m = JSON.parse(v || '{}') as Partial<Media>;
    return { photos: m.photos ?? [], video: m.video, sound: m.sound };
  } catch {
    return { photos: [] };
  }
};
const hasMedia = (m: Media) => m.photos.length > 0 || !!m.video || !!m.sound;
const readTop = (v?: string) => (v ? v.split('|').filter((x) => QUOTE_FACTORS.includes(x)) : []);
const byAgent = (v: V) => v.agent !== 'me';

/* ---------- who it goes to ---------- */

type Pick = { name: string; favorite: boolean; note: string };
/** Your favorites in this kind of work, and others who do it: ones you've worked with, then more on HouseCue */
function vendorsFor(v: V, fresh: boolean, taskId?: string): { favs: Pick[]; others: Pick[] } {
  if (!v.category) return { favs: [], others: [] };
  const inTrade = (trade: string) => (categoryOf(trade) || OTHER) === v.category;
  const favs = (fresh ? [] : favorites())
    .map((id) => PROS[id])
    .filter((p) => p && inTrade(p.trade))
    .map((p) => ({ name: p.name, favorite: true, note: `★ ${p.rating}` }));
  const names = new Set(favs.map((f) => f.name));
  const others: Pick[] = [];
  const add = (name: string, note: string) => {
    if (names.has(name)) return;
    names.add(name);
    others.push({ name, favorite: false, note });
  };
  for (const k of knownVendors(fresh)) if (inTrade(k.trade)) add(k.name, k.note);
  for (const o of prosForWork(v.title ?? '', taskId ?? null, v.category).outreach) add(o.name, `★ ${o.rating.stars}`);
  // One you came here to ask (Ask for a Quote on a vendor) is always in the list
  for (const name of readNames(v.picked)) add(name, 'Your pick');
  return { favs, others: [...others.filter((o) => readNames(v.picked).includes(o.name)), ...others.filter((o) => !readNames(v.picked).includes(o.name))].slice(0, 8) };
}
/** The vendors ticked: favorites unless you took them off, and any others you picked */
function tickedIn(v: V, fresh: boolean): string[] {
  const { favs } = vendorsFor(v, fresh);
  const off = readNames(v.off);
  return [...new Set([...favs.map((f) => f.name).filter((n) => !off.includes(n)), ...readNames(v.picked)])];
}
/** How many are asked: as many as you want, or everyone you ticked when that's more */
const askedCount = (v: V, ticked: string[]) => (byAgent(v) ? Math.max(Number(v.count) || 3, ticked.length) : ticked.length);

function VendorsField({ v, set, error, fresh, taskId }: { v: V; set: (k: string, x: string) => void; error?: string; fresh: boolean; taskId?: string }) {
  const { favs, others } = vendorsFor(v, fresh, taskId);
  const ticked = tickedIn(v, fresh);
  const agent = byAgent(v);
  const showOthers = !agent || v.all === '1' || readNames(v.picked).length > 0;
  const toggle = (p: Pick) => {
    const on = ticked.includes(p.name);
    const key = p.favorite ? 'off' : 'picked';
    const list = readNames(v[key]);
    const add = p.favorite ? on : !on;
    set(key, JSON.stringify(add ? [...list, p.name] : list.filter((x) => x !== p.name)));
    set('vendors', '');
  };
  const chips = (list: Pick[], label: string) => (
    <ChipGroup role="group" aria-label={label} className="hc-task-chips">
      {list.map((p) => (
        <Chip key={p.name} size="small" aria-pressed={ticked.includes(p.name)} selected={ticked.includes(p.name)} title={p.note} className="hc-task-chip-lead" onClick={() => toggle(p)}>
          {ticked.includes(p.name) && <Icon name="check" size={16} />}
          {p.name}
        </Chip>
      ))}
    </ChipGroup>
  );
  if (!v.category) return <p className="hc-small hc-muted hc-rq-note">Pick the kind of work above to see your favorites for it.</p>;
  const kind = v.category === OTHER ? 'this work' : v.category === 'HVAC' ? 'HVAC' : v.category.toLowerCase();
  const more = askedCount(v, ticked) - ticked.length;
  const summary = agent
    ? ticked.length
      ? `Goes to ${listJoin(ticked)}${more > 0 ? `, and your agent finds ${more} new ${more === 1 ? 'vendor' : 'vendors'}` : ''}.`
      : `Your agent finds ${plural(more, 'new vendor')} near you.`
    : ticked.length
      ? `Goes to ${listJoin(ticked)}, and no one else.`
      : 'Tick the vendors you want quotes from.';
  return (
    <div className="hc-rq-vendors" tabIndex={-1} aria-invalid={!!error || undefined}>
      {favs.length > 0 && (
        <div className="hc-task-field">
          <span className="hc-input__label">Your Favorites for {v.category === OTHER ? 'This' : v.category}</span>
          {chips(favs, 'Your favorites')}
        </div>
      )}
      {showOthers ? (
        <div className="hc-task-field">
          <span className="hc-input__label">{favs.length ? 'More Vendors' : 'Vendors'}</span>
          {chips(others, 'More vendors')}
        </div>
      ) : (
        <Button variant="link" size="small" className="hc-rq-more" onClick={() => set('all', '1')}>
          {favs.length ? 'Pick Other Vendors' : 'Pick Vendors Yourself'}
        </Button>
      )}
      {error ? (
        <p className="hc-small hc-task-field__error" role="alert">
          {error}
        </p>
      ) : (
        <p className="hc-small hc-muted" aria-live="polite">
          {!favs.length && !fresh && agent && !ticked.length ? `No favorites for ${kind} yet. ` : ''}
          {summary} {!agent && 'Someone not listed? Add them once it’s sent.'}
        </p>
      )}
    </div>
  );
}

/* ---------- what matters most ---------- */

/** Up to three, numbered in the order you tap them; tap one again to take it off */
function TopThree({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const top = readTop(value);
  const toggle = (f: string) => onChange((top.includes(f) ? top.filter((x) => x !== f) : [...top, f]).join('|'));
  return (
    <div className="hc-task-field">
      <ChipGroup role="group" aria-label="What matters most, up to three in order" className="hc-task-chips">
        {QUOTE_FACTORS.map((f) => {
          const at = top.indexOf(f);
          return (
            <Chip key={f} size="small" aria-pressed={at >= 0} selected={at >= 0} disabled={at < 0 && top.length === 3} aria-label={at >= 0 ? `${f}, number ${at + 1}` : f} className="hc-task-chip-lead" onClick={() => toggle(f)}>
              {at >= 0 && (
                <span className="hc-rq-rank" aria-hidden>
                  {at + 1}
                </span>
              )}
              {f}
            </Chip>
          );
        })}
      </ChipGroup>
      <p className="hc-small hc-muted" aria-live="polite">
        {top.length === 0 ? 'Tap the most important first.' : top.length < 3 ? `Pick ${3 - top.length} more, or leave it there.` : 'That’s your top 3. Tap one to change it.'}
      </p>
    </div>
  );
}

/* ---------- photos, video and sound ---------- */

function MediaField({ value, onChange, jobId }: { value: string; onChange: (v: string) => void; jobId?: string }) {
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
      <span className="hc-input__label">Show or Tell Them</span>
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

function LinksField({ value, onChange, options, words }: { value: string; onChange: (v: string) => void; options: TaskLink[]; /** What's written so far: an appliance named in it is offered */ words: string }) {
  const keys = readLinks(value);
  const chosen = keys.map((k) => options.find((o) => linkKey(o) === k)).filter((l): l is TaskLink => !!l);
  const text = words.toLowerCase();
  const named = options.filter((o) => o.kind === 'Appliance' && o.title.length > 3 && text.includes(o.title.toLowerCase()) && !keys.includes(linkKey(o))).slice(0, 2);
  const add = (l: TaskLink) => onChange(writeLinks([...keys, linkKey(l)]));
  return (
    <div className="hc-task-links">
      <LinkPicker
        inline
        title={<span className="hc-input__label">Links{chosen.length > 0 && ` (${chosen.length})`}</span>}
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
    </div>
  );
}

/* ---------- sending it ---------- */

const PRELOAD_MS = 3000;
/** Your agent is on it: three steps tick off, then the quote's page opens */
function AgentPreloader({ asked, onDone }: { asked: number; onDone: () => void }) {
  const steps = ['Reading what you wrote', 'Matching vendors to what you need', `Asking ${plural(asked, 'vendor')} for quotes`];
  const [at, setAt] = useState(0);
  useEffect(() => {
    const ticks = steps.slice(1).map((_, i) => window.setTimeout(() => setAt(i + 1), ((i + 1) * PRELOAD_MS) / steps.length));
    const done = window.setTimeout(onDone, PRELOAD_MS);
    return () => [...ticks, done].forEach((t) => window.clearTimeout(t));
    // Runs once: the timers start when it opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="hc-rq-preload">
      <div className="hc-rq-preload__card" role="status" aria-live="polite">
        <span className="hc-rq-preload__spinner" aria-hidden />
        <div>
          <p className="hc-large-bold">Your agent is on it</p>
          <p className="hc-small hc-muted">This takes a few seconds.</p>
        </div>
        <ol className="hc-rq-preload__steps">
          {steps.map((s, i) => (
            <li key={s} className={i < at ? 'is-done' : i === at ? 'is-current' : undefined}>
              <span className="hc-rq-preload__mark" aria-hidden>
                {i < at ? <Icon name="check" size={16} /> : null}
              </span>
              <span className="hc-small">{s}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/** What it will send, by its buttons, and what would help most if it's still empty */
function summary(v: V, fresh: boolean, editing: boolean) {
  const n = askedCount(v, tickedIn(v, fresh));
  const items = [
    v.category || 'Kind of work not picked',
    !editing && (byAgent(v) ? `${plural(n, 'quote')} · agent handles it` : `${plural(n, 'vendor')} · you handle it`),
    v.needBy && `Needed by ${WEEKDAYS_SHORT[new Date(`${v.needBy}T12:00`).getDay()]}, ${dayLabel(v.needBy)}`,
  ].filter(Boolean);
  const missing = [!v.description?.trim() && 'details', !hasMedia(readMedia(v.media)) && 'a photo', readTop(v.top).length === 0 && 'your top 3'].filter((x): x is string => !!x);
  return (
    <>
      {items.map((item, i) => (
        <Fragment key={i}>
          {i > 0 && <span aria-hidden>·</span>}
          <span>{item}</span>
        </Fragment>
      ))}
      {missing.length > 0 && (
        <span className="hc-rq-tip">
          <Icon name="sparkle" size={16} /> Add {listJoin(missing)} for closer quotes.
        </span>
      )}
    </>
  );
}

const SECTIONS = [
  { id: 'what', title: 'What You Need', hint: 'Name it and tell vendors what’s going on. Photos get you closer prices.' },
  { id: 'links', title: 'Linked To', hint: 'The appliance it’s about, or a document, project or task that helps. Vendors see its details.' },
  { id: 'top', title: 'What Matters Most', hint: 'Pick your top 3, in order. Vendors see them, so they can quote with that in mind.' },
  { id: 'who', title: 'Who Gets It', hint: 'Who looks after this request, and which vendors are asked.' },
  { id: 'when', title: 'When', hint: 'When you need it done, and when someone’s home.' },
  { id: 'more', title: 'More', hint: 'Optional: a budget, what to know before a visit, notes and files.' },
];
const carrier = (key: string): FormDialogField => ({ key, label: key, optional: true, field: { kind: 'custom', render: () => null } });

export function RequestQuotesDialog({ search, onSent, onDraft, onClose }: { search: string; onSent: (id: string, params: URLSearchParams) => void; onDraft: () => void; onClose: () => void }) {
  const params = new URLSearchParams(search);
  const fresh = useNewUser() === 'homeowner';
  const paused = useAgentPaused();
  const navigate = useNavigate();
  const [saved] = useState(() => getOwnerJob(params.get('job')));
  const editing = !!saved && saved.stage !== 'draft';
  const [sending, setSending] = useState<{ id: string; asked: number } | null>(null);

  const taskId = params.get('task') ?? saved?.task;
  const { all, fresh: tasksFresh } = useTasks();
  const task = taskId ? all.find((t) => t.id === taskId) : undefined;
  const planTask = findPlanTask(taskId ?? null);

  // The links offered, with the ones already on the draft or the task whatever their kind
  const linkables = useLinkables(taskId);
  const already = ((saved?.links as TaskLink[] | undefined) ?? task?.links ?? []).filter((l) => l.kind !== 'Quote' && l.kind !== 'Budget item');
  const every = LINKS.flatMap((k) => linkables[k]).filter((l) => l.id !== saved?.id);
  const options = [...already.filter((l) => !every.some((x) => linkKey(x) === linkKey(l))), ...every];

  const [start] = useState<V>(() => {
    const appliance = (name?: string) => (name ? options.find((l) => l.kind === 'Appliance' && l.title.toLowerCase() === name.toLowerCase()) : undefined);
    const named = appliance(params.get('item') ? homeItemsFor(fresh).find((i) => i.id === params.get('item'))?.name : task?.system || planTask?.item.split(' · ')[0]);
    const describe = params.get('describe') ?? '';
    const steps = task ? taskSteps(tasksFresh, task.id) : (planTask?.steps ?? []);
    const brief = [steps.length > 0 && `What it involves:\n${steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`, planTask?.part && `Part: ${planTask.part.name}, ${planTask.part.price}.`, task?.notes].filter(Boolean).join('\n\n');
    const title = saved?.title ?? params.get('title') ?? task?.title ?? planTask?.title ?? (describe ? requestTitle(describe, '') : '');
    const description = saved?.description ?? (describe || brief);
    // Ask for a Quote on a vendor: they're ticked, and their trade is the kind of work
    const vendor = params.get('vendor') ?? '';
    const trade = vendor ? categoryOf(Object.values(PROS).find((p) => p.name === vendor)?.trade ?? knownVendors(fresh).find((k) => k.name === vendor)?.trade) : '';
    const words = `${title} ${named?.title ?? ''} ${description}`;
    const category = saved?.category ?? params.get('category') ?? (trade || (vendor ? OTHER : categoryForWords(words)));
    const favs = vendorsFor({ category }, fresh).favs.map((f) => f.name);
    const asked = saved?.howMany ? (saved.askPros ?? []) : undefined;
    const media: Media = {
      photos: saved?.photos?.map((p, i) => ({ id: `saved-${i}`, name: p.name })) ?? [],
      video: saved?.video && { name: saved.video.name, seconds: saved.video.seconds, size: saved.video.size },
      sound: saved?.sound,
    };
    const due = saved ? saved.needBy : (task?.due ?? '');
    const values: V = {
      title,
      category,
      // A kind of work already chosen isn't changed by what you type
      categoryPicked: saved?.category || trade || vendor ? '1' : '',
      description,
      media: JSON.stringify(media),
      links: writeLinks([...new Set([...(named && !saved ? [linkKey(named)] : []), ...already.map(linkKey)])]),
      top: (saved?.priorities ?? []).join('|'),
      agent: (saved ? saved.agent === false : paused) ? 'me' : 'agent',
      count: String(saved?.howMany ?? 3),
      vendors: '',
      off: asked ? JSON.stringify(favs.filter((f) => !asked.includes(f))) : '',
      picked: JSON.stringify(asked ? asked.filter((a) => !favs.includes(a)) : vendor && !favs.includes(vendor) ? [vendor] : []),
      all: '',
      needBy: due && due < TODAY ? TODAY : due,
      home: (saved?.home ?? []).map((h) => h.charAt(0).toUpperCase() + h.slice(1)).join(','),
      window: WINDOWS[saved?.quoteWindow ?? 0],
      budget: saved?.budget ?? (task?.amount != null && !saved ? `About $${task.amount}` : ''),
      visit: saved?.visitNotes ?? '',
      extras: saved?.extras ?? (task?.attachments.length ? JSON.stringify({ notes: '', attachments: task.attachments }) : ''),
    };
    const x = readExtras(values.extras);
    return { ...values, more: details.used({ budget: !!values.budget, visit: !!values.visit, extras: !!x.notes.trim() || x.attachments.length > 0 }) };
  });

  /** Saves what's in the form: a draft, or on its way to vendors */
  const persist = (v: V, stage: 'draft' | 'finding') => {
    const media = readMedia(v.media);
    const links = readLinks(v.links).map((k) => options.find((l) => linkKey(l) === k)).filter((l): l is TaskLink => !!l);
    const item = links.find((l) => l.kind === 'Appliance')?.title ?? '';
    const ticked = tickedIn(v, fresh);
    const shown = (k: Detail) => (isOpen(v, k) ? (v[k] ?? '').trim() : '');
    const from = params.get('from');
    const job: Omit<OwnerJob, 'id' | 'updated'> & { id?: string } = {
      ...saved,
      id: saved?.id,
      title: (v.title ?? '').trim() || (v.description?.trim() ? requestTitle(v.description, '') : 'New request'),
      item,
      icon: item ? iconForSystem(item, fresh) : undefined,
      description: (v.description ?? '').trim(),
      room: '',
      roomItem: '',
      task: taskId,
      base: saved?.base ?? (taskId ? `task=${taskId}` : from === 'plan' ? 'from=plan' : 'from=jobs'),
      needBy: v.needBy ?? '',
      home: v.home ? v.home.toLowerCase().split(',') : [],
      urgency: saved?.urgency ?? 0,
      quoteWindow: saved?.quoteWindow ?? 0,
      stage: editing ? saved.stage : stage,
      category: v.category || undefined,
      priorities: readTop(v.top),
      links,
      budget: shown('budget') || undefined,
      visitNotes: shown('visit') || undefined,
      extras: shown('extras') || undefined,
      photos: media.photos.map((p) => ({ name: p.name, file: !!p.url })),
      video: media.video && { name: media.video.name, seconds: media.video.seconds, size: media.video.size, file: !!media.video.url },
      sound: media.sound,
      // Who was asked stays as it was once it's sent; the quote's page adds more
      ...(editing ? {} : { agent: byAgent(v), howMany: byAgent(v) ? Number(v.count) || 3 : Math.max(1, ticked.length), askPros: ticked, quoteWindow: Math.max(0, WINDOWS.indexOf(v.window)) }),
    };
    const j = saveOwnerJob(job);
    const files: Record<string, string> = {};
    media.photos.forEach((p, i) => p.url && (files[`photo-${i}`] = p.url));
    if (media.video?.url) files.video = media.video.url;
    void saveJobMedia(j.id, files, getOwnerJobs().map((x) => x.id));
    return j;
  };

  const open = (k: Detail) => (v: V) => isOpen(v, k);
  const sent = () => !editing;
  /** The kind of work follows the words until you pick one */
  const suggest = (v: V, set: ((k: string, x: string) => void) | undefined, words: string) => {
    if (!v.categoryPicked) set?.('category', categoryForWords(words));
  };
  const fields: FormDialogField[] = [
    {
      key: 'title',
      label: 'What You Need',
      section: 'what',
      field: { kind: 'custom', render: (value, onChange, v, error, set) => <TitleField value={value} error={error} name="What you need quotes for" placeholder="What do you need quotes for?" missing="Say what you need quotes for." onChange={(x) => (onChange(x), suggest(v, set, `${x} ${v.description}`))} /> },
    },
    {
      key: 'category',
      label: 'Kind of Work',
      section: 'what',
      missingText: 'Pick the kind of work, so the right vendors are asked.',
      field: { kind: 'custom', render: (value, onChange, _v, error, set) => <CategoryChips label="Kind of Work" value={value} error={error} options={CATEGORIES} onChange={(x) => (onChange(x), set?.('categoryPicked', '1'), set?.('vendors', ''))} /> },
    },
    carrier('categoryPicked'),
    {
      key: 'description',
      label: 'Details',
      section: 'what',
      optional: true,
      field: { kind: 'custom', render: (value, onChange, v, _e, set) => <Input label="Details" type="multiline" rows={4} placeholder="e.g. Warm air from the upstairs vents since yesterday. The unit outside is running." value={value} onValueChange={(x) => (onChange(x), suggest(v, set, `${v.title} ${x}`))} /> },
    },
    { key: 'media', label: 'Photos, Video and Sound', section: 'what', optional: true, field: { kind: 'custom', render: (value, onChange) => <MediaField value={value} onChange={onChange} jobId={saved?.id} /> } },
    { key: 'links', label: 'Links', section: 'links', optional: true, field: { kind: 'custom', render: (value, onChange, v) => <LinksField value={value} onChange={onChange} options={options} words={`${v.title} ${v.description}`} /> } },
    { key: 'top', label: 'What Matters Most', section: 'top', optional: true, field: { kind: 'custom', render: (value, onChange) => <TopThree value={value} onChange={onChange} /> } },
    {
      key: 'agent',
      label: 'Who Handles It',
      section: 'who',
      showIf: sent,
      field: {
        kind: 'custom',
        render: (value, onChange, _v, _e, set) => (
          <div role="radiogroup" aria-label="Who handles it" className="hc-rq-who">
            <OptionCard icon="agent" title="My Agent Handles It" description={paused ? 'Your agent is paused right now.' : 'It finds vendors, answers their questions, follows up and compares the quotes. Uses 10 AI credits, only if a quote arrives.'} disabled={paused} selected={value !== 'me'} onClick={() => (onChange('agent'), set?.('vendors', ''))} />
            <OptionCard icon="account" title="I’ll Handle It" description="It goes straight to the vendors you pick. You answer their questions and follow up." selected={value === 'me'} onClick={() => (onChange('me'), set?.('vendors', ''))} />
          </div>
        ),
      },
    },
    { key: 'count', label: 'How Many Quotes', section: 'who', showIf: (v) => sent() && byAgent(v), field: { kind: 'custom', render: (value, onChange) => <ChoiceChips label="How Many Quotes" options={COUNTS} value={value} onChange={onChange} other={false} keep /> } },
    {
      key: 'vendors',
      label: 'Vendors',
      section: 'who',
      showIf: sent,
      optional: (v) => byAgent(v) || !v.category || tickedIn(v, fresh).length > 0,
      missingText: 'Tick at least one vendor to ask.',
      field: { kind: 'custom', render: (_value, _onChange, v, error, set) => <VendorsField v={v} set={set!} error={error} fresh={fresh} taskId={taskId} /> },
    },
    carrier('off'),
    carrier('picked'),
    carrier('all'),
    { key: 'needBy', label: 'Needed By', section: 'when', optional: true, field: { kind: 'custom', render: (value, onChange) => <DueChips value={value} onChange={onChange} short label="Needed By" /> } },
    { key: 'home', label: 'When You’re Home', section: 'when', optional: true, field: { kind: 'custom', render: (value, onChange) => <HomeChips value={value} onChange={onChange} /> } },
    { key: 'window', label: 'Get Quotes Within', section: 'when', showIf: sent, field: { kind: 'custom', render: (value, onChange) => <ChoiceChips label="Get Quotes Within" options={[WINDOWS[1], WINDOWS[0], WINDOWS[2]]} value={value} onChange={onChange} other={false} keep /> } },
    { key: 'budget', label: 'Budget', section: 'more', optional: true, showIf: open('budget'), field: { kind: 'custom', render: (value, onChange, v, _e, set) => <Block k="budget" values={v} set={set}><Input label="Budget" placeholder="e.g. Up to $300" value={value} onValueChange={onChange} /></Block> } },
    { key: 'visit', label: 'Before They Visit', section: 'more', optional: true, showIf: open('visit'), field: { kind: 'custom', render: (value, onChange, v, _e, set) => <Block k="visit" values={v} set={set}><Input label="Before They Visit" type="multiline" rows={2} placeholder="Parking, pets, stairs, tight spaces. Leave out gate codes: you share those once you’ve booked." value={value} onValueChange={onChange} /></Block> } },
    { key: 'extras', label: 'Notes & Files', section: 'more', optional: true, showIf: open('extras'), field: { kind: 'custom', render: (value, onChange, v, _e, set) => <Block k="extras" label="Notes & Files" values={v} set={set}><NotesAndAttachments value={value} onChange={onChange} /></Block> } },
    { key: 'more', label: 'Add Details', section: 'more', optional: true, field: { kind: 'custom', render: (_value, onChange, v) => <details.Chips values={v} onChange={onChange} /> } },
  ];

  if (sending) return <AgentPreloader asked={sending.asked} onDone={() => onSent(sending.id, params)} />;
  return (
    <FormDialog
      title={editing ? 'Edit Request' : 'Request Quotes'}
      description={task && !editing ? `For your task ${task.ref} · ${task.title}` : undefined}
      submitLabel={editing ? 'Save Changes' : 'Request Quotes'}
      width="wide"
      sections={SECTIONS}
      sectionsLayout="cards"
      fields={fields}
      values={start}
      summary={(v) => summary(v, fresh, editing)}
      extraAction={editing ? undefined : { label: 'Save Draft', variant: 'secondary', onClick: (v) => (persist(v, 'draft'), onDraft()) }}
      onSave={(v) => {
        // Booking isn't open where this home is yet (?state=not-open): the waitlist
        if (params.get('state') === 'not-open') return (onClose(), navigate(screenPath('C55')));
        const j = persist(v, 'finding');
        if (editing) return onClose();
        if (byAgent(v)) setSending({ id: j.id, asked: askedCount(v, tickedIn(v, fresh)) });
        else onSent(j.id, params);
      }}
      onCancel={onClose}
    />
  );
}

/** Shows Request Quotes over any page (StepPage), and says when a draft was saved */
export function RequestQuotesHost() {
  const request = useRequestQuotes();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [query, setQuery] = useSearchParams();
  const [draftSaved, setDraftSaved] = useState(false);
  const at = useRef(pathname);

  // Going to another page (Back) closes it
  useEffect(() => {
    if (at.current === pathname) return;
    at.current = pathname;
    closeRequestQuotes();
  }, [pathname]);
  // A link to the old page lands here with what it asked for
  const asked = query.get('request');
  useEffect(() => {
    if (asked == null) return;
    openRequestQuotes(asked);
    setQuery(
      (q) => {
        const next = new URLSearchParams(q);
        next.delete('request');
        return next;
      },
      { replace: true },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked]);
  useEffect(() => {
    if (!draftSaved) return;
    const t = window.setTimeout(() => setDraftSaved(false), 6000);
    return () => window.clearTimeout(t);
  }, [draftSaved]);

  const sent = (id: string, params: URLSearchParams) => {
    closeRequestQuotes();
    const from = params.get('from');
    const task = params.get('task');
    // Its breadcrumb starts where the request did: a property, its task, Tasks, the Dashboard or Quotes
    const via = params.get('prop') === 'jobs' || from === 'property' ? 'property' : task || from === 'plan' ? 'plan' : from === 'home' ? 'home' : 'jobs';
    navigate(`${quotePath(id, via)}${task && via === 'plan' ? `&task=${task}` : ''}`);
  };
  return (
    <>
      {request && (
        <RequestQuotesDialog
          key={request.n}
          search={request.search}
          onSent={sent}
          onDraft={() => {
            closeRequestQuotes();
            setDraftSaved(true);
          }}
          onClose={closeRequestQuotes}
        />
      )}
      {draftSaved && !request && (
        <div className="hc-rq-toast">
          <Banner tone="success" title="Draft saved" onClose={() => setDraftSaved(false)}>
            <Button
              variant="link"
              size="small"
              onClick={() => {
                setDraftSaved(false);
                navigate(`${screenPath('C40')}?view=quotes`);
              }}
            >
              See It in Quotes
            </Button>
          </Banner>
        </div>
      )}
    </>
  );
}
