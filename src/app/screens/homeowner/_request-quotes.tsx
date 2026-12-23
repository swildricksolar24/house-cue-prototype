import { Fragment, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { listJoin, plural } from '../../format';
import { useAgentPaused } from '../../prototype/agentPaused';
import { getUsualTimes } from '../../prototype/availability';
import { loadJobMedia, saveJobMedia } from '../../prototype/jobMedia';
import { screenPath } from '../../prototype/journeys';
import { useNewUser } from '../../prototype/newUser';
import { getOwnerJob, getOwnerJobs, saveOwnerJob, type OwnerJob } from '../../prototype/ownerJobs';
import { getQuoteDefaults, MAX_QUOTES } from '../../prototype/quoteDefaults';
import { closeRequestQuotes, openRequestQuotes, useRequestQuotes } from '../../prototype/requestQuotes';
import { agentQuestions } from '../../questions/agent';
import { factWords, homeFacts, homeQuestions, urgentFact, type AskContext, type Fact } from '../../questions/homeowner';
import { NO_PICKS, picked, QuestionPicker, type Picks } from '../../questions/Questions';
import { askVendors } from '../../questions/store';
import { requestTitle } from '../../prototype/tenantRequests';
import { FormDialog, type FormDialogField } from '../../shells/EditDialog';
import { categoryForWords, prosForKinds } from './_finding-pros';
import { quoteRefOf } from './_record-refs';
import { favorites, PROS } from './_find-pro-views';
import { makeDetails } from './_form-details';
import { homeItemsFor } from './_items';
import { categoryOf, knownVendors } from './_known-vendors';
import { MediaAttachments, PhotoDialog, SoundDialog, VideoDialog, type MediaKind, type MediaPhoto, type MediaSound, type MediaVideo } from './_media-dialogs';
import { useKindChips } from './_kind-chips';
import { HomeTimesField, homeTimesFromWords, readHomeTimes, sentHomeTimes, writeHomeTimes } from './_home-times';
import { homeTimesText, homeWords, quotesDueText } from './_owner-jobs';
import { setProjectState, type Project } from './_project-data';
import { getProjectEdit, saveProjectEdit, type ProjectEdit } from './_project-edits';
import { quoteAppliance, quotePath } from './_project-parts';
import { withLog } from './_project-state';
import { AgentAsks, ReviewPart } from './_request-steps';
import { deadlineLine, shortDay, tellVendors, toldText, vendorsToTell } from './_request-changes';
import { byAgent, COUNTS, MIN_TOP, readTop, topError, topMissing, UsualChoices, WhatMatters, WhoHandles, windowFields, windowIn, windowText, windowValues } from './_quote-choices';
import { VendorPicker } from './_vendor-picker';
import { findPlanTask } from './_saved-tasks';
import { NotesAndAttachments, readExtras } from './_task-attachments';
import { ChoiceChips, DueChips, PriorityButtons, TitleField } from './_task-fields';
import { LinkPicker, LinkRows } from './_task-link-picker';
import { readLinks, writeLinks } from './_task-smart';
import { OTHER_KIND as OTHER, ownKinds, WORK_KINDS } from './_work-kinds';
import { addDays, dayLabel, iconForSystem, linkKey, taskSteps, TODAY, useLinkables, useTasks, WEEKDAYS_SHORT, type LinkKind, type TaskLink, type TaskPriority } from './_tasks';
import './_request-quotes.css';

/**
 * Review change (simpler Request Quotes): one pop-up, laid out like Add Task, in three steps:
 * 1. The Job: what you need (name, kind of work, details, photos, video, sound), what it's linked to, and up to three quick
 *    questions from your agent about it (questions/homeowner.ts). Vendors see your answers.
 * 2. Vendors and Timing: what matters most (your top 3 or more, which vendors see), who gets it, when, and anything more. It
 *    starts filled in with your usual choices; an answer that can't wait sets High priority, and says why.
 * 3. Review and Send: your request at a glance, and the questions vendors answer with their price (questions/agent.ts).
 * No room or item: an appliance is linked when it's about one. Only the name, the kind of work and your top 3 are needed.
 * Save Draft, on every step, keeps it under Quotes.
 *
 * Kind of work: one or more. HouseCue suggests one from the words, marked with a sparkle in its own colour; it follows
 * the words as they change and goes when they're erased. The ones you pick yourself (a tick) are never changed by typing.
 *
 * Who gets it: your agent handles it (your favorites in these kinds of work start ticked and it finds new vendors for the
 * rest of the quotes you want), or you do (it goes only to the vendors you tick, and the agent stays out of it).
 *
 * What matters most, who handles it, how many quotes and how soon start with your usual choices (Settings, Quotes:
 * prototype/quoteDefaults.ts), and when you're home with your usual times (Settings, Availability).
 *
 * It opens over any page (prototype/requestQuotes.ts).
 *
 * Edit Request on a quote's page is this same form on one page (`project`), for one you made or a sample one. The vendors already asked
 * are listed and stay asked; you can add more, change who handles it, and when quotes are due. Saving tells every vendor
 * asked what changed (_request-changes.tsx); your budget is only for you and your agent, so a new one isn't sent.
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

const CATEGORIES = [...WORK_KINDS, OTHER];
/** What a vendor can be shown (not other quotes or your budget) */
const LINKS: LinkKind[] = ['Appliance', 'Document', 'Project', 'Service plan', 'Task'];
/** A comma list in the form's values */
const readList = (v?: string) => (v ? v.split(',') : []);

/** The kinds of work picked, with Other's in your own words */
const kindsIn = (v: V) => {
  const on = readList(v.category);
  return [...new Set([...on.filter((k) => k !== OTHER), ...(on.includes(OTHER) ? ownKinds(v.ownKind) : [])])];
};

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

/* ---------- who it goes to ---------- */

/** Your favorites in these kinds of work */
function favoritesFor(v: V): string[] {
  const kinds = kindsIn(v);
  return favorites().map((id) => PROS[id]).filter((p) => p && kinds.includes(categoryOf(p.trade))).map((p) => p.name);
}
/** The vendors ticked: favorites unless you took them off, and any others you picked. Editing: only the ones you add */
function tickedIn(v: V): string[] {
  const off = readNames(v.off);
  return [...new Set([...(v.asked ? [] : favoritesFor(v).filter((n) => !off.includes(n))), ...readNames(v.picked)])];
}
/** How many are asked now: as many as you want (less the ones already asked), or everyone you ticked when that's more */
const askedCount = (v: V, ticked: string[]) => (byAgent(v) ? Math.max((Number(v.count) || 1) - readNames(v.asked).length, ticked.length) : ticked.length);

/** Your favorites as chips, the others you picked, and Search Vendors for anyone else (_vendor-picker.tsx) */
function VendorsField({ v, set, error, fresh, already }: { v: V; set: (k: string, x: string) => void; error?: string; fresh: boolean; /** Editing: who has it, and where their quote is */ already: { name: string; note: string }[] }) {
  const editing = already.length > 0;
  const favs = favoritesFor(v).filter((n) => !already.some((a) => a.name === n));
  const ticked = tickedIn(v);
  const agent = byAgent(v);
  const others = ticked.filter((n) => !favs.includes(n));
  const toggle = (name: string) => {
    const on = ticked.includes(name);
    const without = (k: string) => readNames(v[k]).filter((x) => x !== name);
    // A favorite starts ticked, so taking it off is what's kept
    if (!editing && favs.includes(name)) set('off', JSON.stringify(on ? [...without('off'), name] : without('off')));
    if (editing || on || !favs.includes(name)) set('picked', JSON.stringify(on ? without('picked') : [...without('picked'), name]));
    set('vendors', '');
  };
  const chips = (list: string[], label: string) => (
    <ChipGroup role="group" aria-label={label} className="hc-task-chips">
      {list.map((n) => (
        <Chip key={n} size="small" aria-pressed={ticked.includes(n)} selected={ticked.includes(n)} className="hc-task-chip-lead" onClick={() => toggle(n)}>
          {ticked.includes(n) && <Icon name="check" size={16} />}
          {n}
        </Chip>
      ))}
    </ChipGroup>
  );
  const kinds = kindsIn(v);
  const kind = kinds.length ? listJoin(kinds.map((k) => (k === 'HVAC' ? k : k.toLowerCase()))) : 'this work';
  const more = askedCount(v, ticked) - ticked.length;
  const summary = editing
    ? ticked.length || more
      ? `Also goes to ${listJoin([...ticked, ...(more ? [`${plural(more, 'new vendor')} your agent finds`] : [])])}.`
      : 'Add more vendors, or leave it as it is.'
    : agent
    ? ticked.length
      ? `Goes to ${listJoin(ticked)}${more > 0 ? `, and your agent finds ${more} new ${more === 1 ? 'vendor' : 'vendors'}` : ''}.`
      : `Your agent finds ${plural(more, 'new vendor')} near you.`
    : ticked.length
      ? `Goes to ${listJoin(ticked)}, and no one else.`
      : 'Pick the vendors you want quotes from.';
  return (
    <div className="hc-rq-vendors" tabIndex={-1} aria-invalid={!!error || undefined}>
      {editing && (
        <div className="hc-task-field">
          <span className="hc-input__label">Already Asked</span>
          <ul className="hc-rq-asked">
            {already.map((a) => (
              <li key={a.name}>
                <span className="hc-small-bold">{a.name}</span>
                <span className="hc-small hc-muted">{a.note}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {favs.length > 0 && (
        <div className="hc-task-field">
          <span className="hc-input__label">Your Favorites for {kinds.length ? listJoin(kinds) : 'This'}</span>
          {chips(favs, 'Your favorites')}
        </div>
      )}
      {others.length > 0 && (
        <div className="hc-task-field">
          <span className="hc-input__label">Vendors You Picked</span>
          {chips(others, 'Vendors you picked')}
        </div>
      )}
      <VendorPicker fresh={fresh} kinds={kinds.filter((k) => WORK_KINDS.includes(k))} top={readTop(v.top)} ticked={ticked} exclude={already.map((a) => a.name)} onToggle={toggle} />
      {error ? (
        <p className="hc-small hc-task-field__error" role="alert">
          {error}
        </p>
      ) : (
        <p className="hc-small hc-muted" aria-live="polite">
          {v.category && !editing && !favs.length && !fresh && agent && !ticked.length ? `No favorites for ${kind} yet. ` : ''}
          {summary.replace(/\.\.$/, '.')} {!agent && !editing && 'Someone not listed? Add them once it’s sent.'}
        </p>
      )}
    </div>
  );
}

/* ---------- the kind of work ---------- */

/**
 * As many as it needs. A suggested one has a sparkle and its own colour; yours have a tick. Tapping a suggested one takes it
 * off, and it stays off while you type
 */
function KindChips({ v, value, onChange, set, error }: { v: V; value: string; onChange: (x: string) => void; set: (k: string, x: string) => void; error?: string }) {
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
      <span className="hc-input__label">Kind of Work</span>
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
function AgentPreloader({ asked, questions, onDone }: { asked: number; questions: number; onDone: () => void }) {
  const steps = ['Reading what you wrote', 'Matching vendors to what you need', `Asking ${plural(asked, 'vendor')} for quotes${questions ? ` and ${plural(questions, 'answer')}` : ''}`];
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
function summary(v: V, editing: boolean, /** Editing: how many vendors hear about it, once something they see has changed */ tell = 0, /** Which step it's on */ step = 0, /** Your agent's questions for you, not answered yet */ left = 0) {
  if (!editing && step === 2) {
    const asks = picked(readAsks(v.asks)).length;
    return <span>{asks ? `${plural(asks, 'question')} for vendors included` : 'No questions for vendors'}</span>;
  }
  const n = askedCount(v, tickedIn(v));
  // The first step is only about the job
  const items = !editing && step === 0 ? [] : [
    listJoin(kindsIn(v)) || 'Kind of work not picked',
    !editing && (byAgent(v) ? `${plural(n, 'quote')} · agent handles it` : `${plural(n, 'vendor')} · you handle it`),
    v.priority !== 'Normal' && `${v.priority} priority`,
    v.needBy && `Completed by ${WEEKDAYS_SHORT[new Date(`${v.needBy}T12:00`).getDay()]}, ${dayLabel(v.needBy)}`,
  ].filter(Boolean);
  const job = editing || step === 0;
  const missing = [job && !v.description?.trim() && 'details', job && !hasMedia(readMedia(v.media)) && 'a photo', !editing && step === 1 && readTop(v.top).length < MIN_TOP && 'your top 3'].filter((x): x is string => !!x);
  return (
    <>
      {items.map((item, i) => (
        <Fragment key={i}>
          {i > 0 && <span aria-hidden>·</span>}
          <span>{item}</span>
        </Fragment>
      ))}
      {tell > 0 ? (
        <span className="hc-rq-tip">
          <Icon name="notification" size={16} /> {tell === 1 ? '1 vendor' : `${tell} vendors`} will be told what changed.
        </span>
      ) : !editing && step === 0 && left > 0 ? (
        <span className="hc-rq-tip">
          <Icon name="agent" size={16} /> Your agent has {plural(left, 'quick question')} for you at the end of this step.
        </span>
      ) : missing.length > 0 && (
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
  {
    id: 'ask',
    title: 'A Few Questions From Your Agent',
    hint: (v: V) => (byAgent(v) || v.agentIdeas || v.answers ? 'Tap an answer, or skip any. Vendors see your answers, so they can price it closer.' : 'You handle this one yourself. Your agent can still ask what vendors usually want to know.'),
  },
  { id: 'top', title: 'What Matters Most', hint: 'Pick at least your top 3, in order, and more if you like. Vendors see them, so they can quote with that in mind.' },
  { id: 'who', title: 'Who Gets It', hint: 'Who looks after this request, and which vendors are asked.' },
  { id: 'when', title: 'When', hint: 'How urgent it is, when you want it finished, when someone’s home, and how soon you want quotes.' },
  { id: 'more', title: 'More', hint: 'Optional: a budget, what to know before a visit, notes and files.' },
  { id: 'review', title: 'Your Request', hint: 'What goes to vendors. Your budget stays with you.' },
  { id: 'asks', title: 'Questions for Vendors', hint: 'They answer with their price, and you compare the answers side by side. Untick any you don’t want.' },
];
const STEPS = [
  { title: 'The Job', sections: ['what', 'links', 'ask'] },
  { title: 'Vendors and Timing', sections: ['top', 'who', 'when', 'more'] },
  { title: 'Review and Send', sections: ['review', 'asks'] },
];

/* ---------- questions, both ways ---------- */

/** Your answers to your agent, by question */
const readAnswers = (v?: string): Record<string, string> => {
  try {
    return v ? (JSON.parse(v) as Record<string, string>) : {};
  } catch {
    return {};
  }
};
/** What vendors are asked. `from`: what your agent offered when they were picked; `mine`: you've changed the picks */
type Asks = Picks & { from: string[]; mine: boolean };
const readAsks = (v?: string): Asks => {
  try {
    return { ...NO_PICKS, from: [], mine: false, ...(v ? (JSON.parse(v) as Partial<Asks>) : {}) };
  } catch {
    return { ...NO_PICKS, from: [], mine: false };
  }
};

/* ---------- editing one that's out ---------- */

/** A sample quote's due date ("Nov 22") as Get Quotes Within has it */
function dueIn(due?: string): Pick<OwnerJob, 'quoteWindow' | 'quoteWithin'> {
  const day = due?.match(/[A-Z][a-z]{2} \d{1,2}/)?.[0];
  const n = day ? Math.round((new Date(`${day}, ${TODAY.slice(0, 4)} 12:00`).getTime() - new Date(`${TODAY}T12:00`).getTime()) / 86_400_000) : 1;
  return n === 2 ? { quoteWindow: 2 } : n > 2 ? { quoteWindow: 0, quoteWithin: { n, unit: 'days' } } : { quoteWindow: 0 };
}

/** Its kinds of work, as Request Quotes has them. Changed on its project's page (Edit Project), it's one category */
export const requestKinds = (p: Project, known?: string[]) =>
  known && listJoin(known) === p.category ? known : [categoryOf(p.category) || (WORK_KINDS.includes(p.category) ? p.category : categoryForWords(`${p.title} ${p.description}`) || p.category)];

/** A quote as this form's saved request, with everything changed since on top: one you made, or a sample one */
function requestFrom(p: Project, job: OwnerJob | undefined, edit: ProjectEdit | undefined): OwnerJob {
  const r = edit?.request;
  const known = r?.kinds ?? job?.kinds;
  const kinds = requestKinds(p, known);
  const own = p.photos.filter((ph) => ph.phase === 'Reported' && ph.id !== 'mine');
  return {
    ...(job ?? { id: p.id, item: '', room: '', roomItem: '', base: 'from=jobs', urgency: 0, stage: 'finding', updated: 0, ...dueIn(p.quotesDue), photos: own.filter((ph) => !ph.video).map((ph) => ({ name: ph.label, file: false })), video: own.some((ph) => ph.video) ? { name: 'Your video', size: '', file: false } : undefined }),
    ...r,
    title: p.title,
    description: p.description === p.title && !job?.description ? '' : p.description,
    needBy: p.needBy ?? '',
    priority: p.priority,
    budget: p.budget,
    kinds,
    suggestedKinds: known === kinds ? job?.suggestedKinds : [],
    priorities: p.priorities,
    links: p.links,
    visitNotes: p.visitNotes,
    extras: p.extras,
    agent: !p.selfRun,
    homeTimes: (edit?.homeTimes !== undefined ? edit.homeTimes : job?.homeTimes) ?? undefined,
    home: edit?.homeTimes !== undefined ? [] : (job?.home ?? []),
  };
}

const mediaNames = (v?: string) => {
  const m = readMedia(v);
  return JSON.stringify([m.photos.map((p) => p.name), m.video?.name, m.sound?.seconds]);
};
const homeOf = (v?: string) => JSON.stringify(sentHomeTimes(readHomeTimes(v)) ?? null);
/** A detail's value: only while it's open */
const shownIn = (v: V, k: Detail) => (isOpen(v, k) ? (v[k] ?? '').trim() : '');

/** What's different from when it opened */
function changedIn(a: V, b: V) {
  const differs = (f: (v: V) => string) => f(a) !== f(b);
  const due = (v: V) => JSON.stringify(windowIn(v));
  return {
    title: differs((v) => (v.title ?? '').trim()),
    kinds: differs((v) => kindsIn(v).join()),
    description: differs((v) => (v.description ?? '').trim()),
    media: differs((v) => mediaNames(v.media)),
    links: differs((v) => v.links ?? ''),
    answers: differs((v) => v.answers ?? ''),
    top: differs((v) => v.top ?? ''),
    priority: differs((v) => v.priority),
    needBy: differs((v) => v.needBy ?? ''),
    home: differs((v) => homeOf(v.home)),
    window: differs(due),
    visit: differs((v) => shownIn(v, 'visit')),
    extras: differs((v) => shownIn(v, 'extras')),
    // Not sent to vendors
    budget: differs((v) => shownIn(v, 'budget')),
    agent: differs((v) => v.agent),
  };
}
/** What vendors are told, a short sentence each (never the budget, or who handles it) */
function changeLines(a: V, b: V): string[] {
  const c = changedIn(a, b);
  const rest = [c.kinds && 'kind of work', c.description && 'details', c.media && 'photos, video or sound', c.links && 'links', c.answers && 'answers about the job', c.top && 'what matters most', c.home && 'when someone’s home', c.visit && 'what to know before a visit', c.extras && 'notes and files'].filter((x): x is string => !!x);
  return [
    c.title && `It’s now called “${b.title.trim()}”.`,
    c.priority && `${b.priority} priority.`,
    c.needBy && deadlineLine(b.needBy ?? ''),
    c.window && `Quotes are due ${quotesDueText({ quoteWindow: windowIn(b).window, quoteWithin: windowIn(b).within })}.`,
    rest.length > 0 && `Also changed: ${listJoin(rest)}.`,
  ].filter((x): x is string => !!x);
}

const carrier = (key: string): FormDialogField => ({ key, label: key, optional: true, field: { kind: 'custom', render: () => null } });

export function RequestQuotesDialog({ search = '', project, onSent, onDraft, onSaved, onClose }: { search?: string; /** Edit Request: the quote, with what's been changed on it so far */ project?: Project; onSent?: (id: string, params: URLSearchParams) => void; onDraft?: () => void; /** Edit Request saved: what to say ('' when nothing changed) */ onSaved?: (message: string) => void; onClose: () => void }) {
  const params = new URLSearchParams(search);
  const fresh = useNewUser() === 'homeowner';
  const paused = useAgentPaused();
  const navigate = useNavigate();
  const [job] = useState(() => getOwnerJob(project?.id ?? params.get('job')));
  const [edit] = useState(() => (project ? getProjectEdit(project.id) : undefined));
  const [saved] = useState(() => (project ? requestFrom(project, job, edit) : job));
  const editing = !!project;
  // Who has it already (no one, while it waits on your OK)
  const already = project && project.phase >= 1 ? project.quotes.map((q) => ({ name: q.pro, note: q.status === 'declined' ? 'Declined' : q.price && q.status !== 'waiting' ? `Quoted $${q.price.toLocaleString('en-US')}` : 'Waiting for their quote' })) : [];
  const [sending, setSending] = useState<{ id: string; asked: number; questions: number } | null>(null);

  const taskId = params.get('task') ?? saved?.task;
  const { all, fresh: tasksFresh } = useTasks();
  const task = taskId ? all.find((t) => t.id === taskId) : undefined;
  const planTask = findPlanTask(taskId ?? null);

  // The links offered, with the ones already on the draft or the task whatever their kind
  const linkables = useLinkables(taskId);
  const linked = ((saved?.links as TaskLink[] | undefined) ?? task?.links ?? []).filter((l) => l.kind !== 'Quote' && l.kind !== 'Budget item');
  const every = LINKS.flatMap((k) => linkables[k]).filter((l) => l.id !== saved?.id);
  const options = [...linked.filter((l) => !every.some((x) => linkKey(x) === linkKey(l))), ...every];

  const [start] = useState<V>(() => {
    const appliance = (name?: string) => (name ? options.find((l) => l.kind === 'Appliance' && l.title.toLowerCase() === name.toLowerCase()) : undefined);
    const named = appliance(params.get('item') ? homeItemsFor(fresh).find((i) => i.id === params.get('item'))?.name : project ? !edit?.request?.links && !project.links.length && quoteAppliance(project) || undefined : task?.system || planTask?.item.split(' · ')[0]);
    const describe = params.get('describe') ?? '';
    const steps = task ? taskSteps(tasksFresh, task.id) : (planTask?.steps ?? []);
    const brief = [steps.length > 0 && `What it involves:\n${steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`, planTask?.part && `Part: ${planTask.part.name}, ${planTask.part.price}.`, task?.notes].filter(Boolean).join('\n\n');
    const title = saved?.title ?? params.get('title') ?? task?.title ?? planTask?.title ?? (describe ? requestTitle(describe, '') : '');
    const description = saved?.description ?? (describe || brief);
    // Ask for a Quote on a vendor: they're ticked, and their trade is the kind of work
    const vendor = params.get('vendor') ?? '';
    const theirs = vendor ? (Object.values(PROS).find((p) => p.name === vendor)?.trade ?? knownVendors(fresh).find((k) => k.name === vendor)?.trade ?? '') : '';
    const trade = categoryOf(theirs) || theirs;
    const words = `${title} ${named?.title ?? ''} ${description}`;
    const category = saved?.category ?? params.get('category') ?? (trade || (vendor ? OTHER : categoryForWords(words)));
    // What was picked: from the words it's a suggestion; saved, from a vendor's trade or a link's, it's yours
    const found = saved?.kinds ?? readList(category);
    const own = found.filter((k) => !CATEGORIES.includes(k));
    const kinds = [...found.filter((k) => CATEGORIES.includes(k)), ...(own.length && !found.includes(OTHER) ? [OTHER] : [])];
    const autoKind = saved ? (saved.suggestedKinds ?? []) : params.get('category') || trade || vendor ? [] : kinds;
    const favs = favoritesFor({ category: kinds.join(',') });
    const asked = saved?.howMany ? (saved.askPros ?? []) : undefined;
    const media: Media = {
      photos: saved?.photos?.map((p, i) => ({ id: `saved-${i}`, name: p.name })) ?? [],
      video: saved?.video && { name: saved.video.name, seconds: saved.video.seconds, size: saved.video.size },
      sound: saved?.sound,
    };
    const due = saved ? saved.needBy : (task?.due ?? '');
    // Your usual choices, until it's been through this form (a draft made from a task hasn't)
    const usual = getQuoteDefaults();
    const asIs = editing || saved?.howMany ? saved : undefined;
    const values: V = {
      title,
      category: kinds.join(','),
      autoKind: autoKind.join(','),
      kindOff: '',
      ownKind: own.join(', '),
      description,
      media: JSON.stringify(media),
      links: writeLinks([...new Set([...(named && (editing || !saved) ? [linkKey(named)] : []), ...linked.map(linkKey)])]),
      top: (saved?.priorities ?? (asIs ? [] : usual.top)).join('|'),
      priority: saved?.priority ?? task?.priority ?? 'Normal',
      // Yours: an answer to your agent doesn't change it
      ownPriority: saved?.priority && saved.priority !== 'Normal' ? '1' : '',
      priorityWhy: '',
      answers: saved?.facts?.length ? JSON.stringify(Object.fromEntries(saved.facts.map((f) => [f.id, f.a]))) : '',
      agentIdeas: '',
      asks: saved?.questions && !editing ? JSON.stringify({ list: saved.questions, draft: '', from: [], mine: true }) : '',
      agent: (asIs ? asIs.agent === false : paused || !usual.agent) ? 'me' : 'agent',
      count: String(Math.min(MAX_QUOTES, editing ? Math.max(1, already.length) : asIs && asIs.agent !== false ? asIs.howMany! : usual.count)),
      vendors: '',
      asked: already.length ? JSON.stringify(already.map((a) => a.name)) : '',
      off: editing ? '' : asked ? JSON.stringify(favs.filter((f) => !asked.includes(f))) : '',
      picked: JSON.stringify(editing ? [] : asked ? asked.filter((a) => !favs.includes(a)) : vendor && !favs.includes(vendor) ? [vendor] : []),
      needBy: !editing && due && due < TODAY ? TODAY : due,
      // A new request starts with your usual times (Settings, Availability); a saved one keeps its own
      home: writeHomeTimes(saved ? (saved.homeTimes ?? homeTimesFromWords(saved.home)) : getUsualTimes()),
      ...windowValues(asIs ? { window: asIs.quoteWindow, within: asIs.quoteWithin } : usual),
      budget: saved?.budget ?? (task?.amount != null && !saved ? `About $${task.amount}` : ''),
      visit: saved?.visitNotes ?? '',
      extras: saved?.extras ?? (task?.attachments.length ? JSON.stringify({ notes: '', attachments: task.attachments }) : ''),
    };
    const x = readExtras(values.extras);
    return { ...values, more: details.used({ budget: !!values.budget, visit: !!values.visit, extras: !!x.notes.trim() || x.attachments.length > 0 }) };
  });

  /** The appliance it's about: linked, or named */
  const aboutIn = (v: V): AskContext => {
    const linkedTo = options.find((l) => l.kind === 'Appliance' && readLinks(v.links).includes(linkKey(l)))?.title;
    const items = homeItemsFor(fresh);
    const item = items.find((i) => i.name === linkedTo) ?? items.find((i) => (v.title ?? '').toLowerCase().includes(i.name.toLowerCase()));
    return { title: v.title ?? '', description: v.description, kinds: kindsIn(v), item };
  };
  /** What you told your agent about it */
  const factsIn = (v: V): Fact[] => homeFacts(aboutIn(v), readAnswers(v.answers));
  /** What your agent would ask vendors, from the form: your answers, the deadline and what matters most count too */
  const ideasIn = (v: V) => agentQuestions({ ...aboutIn(v), item: homeItemsFor(fresh).find((i) => i.name === aboutIn(v).item?.name), description: [v.description, factWords(factsIn(v))].filter(Boolean).join(' '), needBy: v.needBy || undefined, priorities: readTop(v.top), visitNotes: shownIn(v, 'visit') });
  /** Your agent's questions are open (when you handle it, once you ask for them) */
  const asksYou = (v: V) => (byAgent(v) && !paused) || !!v.agentIdeas || !!v.answers;
  /** On the way to a step: what your answers and choices so far mean for it */
  const onStep = (step: number, v: V): V => {
    if (step === 1) {
      if (v.ownPriority) return {};
      const why = urgentFact(factsIn(v));
      return why && start.priority !== 'High' ? { priority: 'High', priorityWhy: why } : { priority: start.priority, priorityWhy: '' };
    }
    const ideas = ideasIn(v).map((x) => x.text);
    const was = readAsks(v.asks);
    // Yours stay; your agent's go when they don't fit any more. Until you change them, its best three are ticked
    const list = was.mine ? was.list.filter((t) => !was.from.includes(t) || ideas.includes(t)) : byAgent(v) ? ideas.slice(0, 3) : [];
    return { asks: JSON.stringify({ ...was, list, from: ideas }) };
  };

  /** Saves what's in the form: a draft, or on its way to vendors */
  const persist = (v: V, stage: 'draft' | 'finding', questions?: string[]) => {
    const media = readMedia(v.media);
    const links = readLinks(v.links).map((k) => options.find((l) => linkKey(l) === k)).filter((l): l is TaskLink => !!l);
    const item = links.find((l) => l.kind === 'Appliance')?.title ?? '';
    const ticked = tickedIn(v);
    const shown = (k: Detail) => shownIn(v, k);
    const from = params.get('from');
    const homeTimes = sentHomeTimes(readHomeTimes(v.home));
    // Other with nothing typed yet stays picked on a draft
    const kinds = kindsIn(v).length ? kindsIn(v) : readList(v.category);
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
      home: homeWords(homeTimes),
      homeTimes,
      urgency: saved?.urgency ?? 0,
      stage: editing ? saved!.stage : stage,
      priority: (v.priority || 'Normal') as TaskPriority,
      sentAs: editing ? (saved!.sentAs ?? { title: saved!.title, item: saved!.item, kinds: (saved!.kinds ?? []).filter((k) => k !== OTHER) }) : undefined,
      category: kinds[0],
      kinds,
      suggestedKinds: readList(v.autoKind),
      priorities: readTop(v.top),
      links,
      budget: shown('budget') || undefined,
      questions: questions ?? (!editing && readAsks(v.asks).mine ? picked(readAsks(v.asks)) : saved?.questions),
      facts: factsIn(v),
      visitNotes: shown('visit') || undefined,
      extras: shown('extras') || undefined,
      photos: media.photos.map((p) => ({ name: p.name, file: !!p.url })),
      video: media.video && { name: media.video.name, seconds: media.video.seconds, size: media.video.size, file: !!media.video.url },
      sound: media.sound,
      // Who was asked stays as it was once it's sent; the ones added are kept with the quote (saveChanges)
      agent: byAgent(v),
      quoteWindow: windowIn(v).window,
      quoteWithin: windowIn(v).within,
      ...(editing ? {} : { howMany: byAgent(v) ? Number(v.count) || 1 : Math.max(1, ticked.length), askPros: ticked }),
    };
    const j = saveOwnerJob(job);
    const files: Record<string, string> = {};
    media.photos.forEach((p, i) => p.url && (files[`photo-${i}`] = p.url));
    if (media.video?.url) files.video = media.video.url;
    void saveJobMedia(j.id, files, getOwnerJobs().map((x) => x.id));
    // They go out with the request, and come back with each quote
    if (!editing && questions?.length) askVendors(quoteRefOf(j.id), j.title, questions.map((text) => ({ text })), []);
    return j;
  };

  /** Edit Request: keeps what changed, tells the vendors who have it, and asks any you added */
  const saveChanges = (v: V) => {
    const p = project!;
    const c = changedIn(start, v);
    const lines = changeLines(start, v);
    const kinds = kindsIn(v);
    const has = already.map((a) => a.name);
    const picked = already.length ? tickedIn(v).filter((n) => !has.includes(n)) : [];
    const more = already.length ? askedCount(v, picked) - picked.length : 0;
    const pros = more > 0 ? prosForKinds(v.title, null, kinds) : undefined;
    const found = pros ? [...pros.outreach, ...pros.morePros].map((o) => o.name).filter((n, i, all) => all.indexOf(n) === i && !has.includes(n) && !picked.includes(n)).slice(0, more) : [];
    const added = [...picked, ...found];
    const invites = [...picked.map((name) => ({ name, by: 'you' as const })), ...found.map((name) => ({ name, by: 'agent' as const }))];
    if (!Object.values(c).some(Boolean) && !added.length) return onSaved?.('');
    if (job) {
      persist(v, 'finding');
      // Its own request has it all now; only a project's room isn't on it
      if (edit) saveProjectEdit(p.id, edit.room !== undefined ? { room: edit.room } : {});
    } else {
      const media = readMedia(v.media);
      const { window, within } = windowIn(v);
      saveProjectEdit(p.id, {
        ...edit,
        ...(c.title && { title: v.title.trim() }),
        ...(c.kinds && { category: listJoin(kinds) }),
        ...(c.description && { description: v.description.trim() }),
        ...(c.priority && { priority: v.priority as TaskPriority }),
        ...(c.needBy && { needBy: v.needBy ?? '' }),
        ...(c.budget && { budget: shownIn(v, 'budget') }),
        ...(c.home && { homeTimes: sentHomeTimes(readHomeTimes(v.home)) ?? null }),
        ...(c.extras && { extras: shownIn(v, 'extras') }),
        // Its appliance is one of the links here
        ...(c.links && { room: '' }),
        request: {
          ...edit?.request,
          ...(c.kinds && { kinds }),
          ...(c.top && { priorities: readTop(v.top) }),
          ...(c.links && { links: readLinks(v.links).map((k) => options.find((l) => linkKey(l) === k)).filter((l): l is TaskLink => !!l) }),
          ...(c.visit && { visitNotes: shownIn(v, 'visit') }),
          ...(c.media && { photos: media.photos.map((x) => ({ name: x.name, file: !!x.url })), video: media.video && { name: media.video.name, seconds: media.video.seconds, size: media.video.size, file: !!media.video.url }, sound: media.sound }),
          ...(c.agent && { agent: byAgent(v) }),
          ...(c.window && { quoteWindow: window, quoteWithin: within }),
        },
      });
    }
    const told = tellVendors(p, lines);
    const agentText = c.agent ? (byAgent(v) ? 'Your agent handles it now.' : 'You handle it now.') : '';
    setProjectState(p.id, (s) => {
      let next = s;
      if (Object.values(c).some(Boolean)) next = withLog(next, 'You updated your request', [...lines, c.budget && 'Budget changed.', agentText, toldText(told)].filter(Boolean).join(' '));
      if (added.length) next = withLog({ ...next, invited: [...(next.invited ?? []), ...invites] }, `You shared your request with ${listJoin(added)}`);
      return next;
    });
    onSaved?.([Object.values(c).some(Boolean) || added.length ? 'Changes saved.' : '', toldText(told), added.length > 0 && `Asked ${listJoin(added)} for a quote.`].filter(Boolean).join(' '));
  };

  const open = (k: Detail) => (v: V) => isOpen(v, k);
  /** Who gets it and when quotes are due: not while it's waiting on your OK */
  const sent = () => !editing || already.length > 0;
  /** The suggested kind of work follows the words, and goes with them; yours stay as they are */
  const suggest = (v: V, set: ((k: string, x: string) => void) | undefined, words: string) => {
    const mine = readList(v.category).filter((k) => !readList(v.autoKind).includes(k));
    // Erased and started again: one you took off can be suggested again
    const off = words.trim() ? readList(v.kindOff) : [];
    const found = categoryForWords(words);
    const auto = found && !mine.includes(found) && !off.includes(found) ? [found] : [];
    set?.('category', [...auto, ...mine].join(','));
    set?.('autoKind', auto.join(','));
    set?.('kindOff', off.join(','));
  };
  /** Step 3: your request at a glance */
  const review = (v: V, go: (step: number) => void) => {
    const m = readMedia(v.media);
    const added = [m.photos.length > 0 && plural(m.photos.length, 'photo'), m.video && 'a video', m.sound && 'a sound'].filter((x): x is string => !!x);
    const to = tickedIn(v);
    const found = askedCount(v, to) - to.length;
    const home = sentHomeTimes(readHomeTimes(v.home));
    const x = readExtras(shownIn(v, 'extras'));
    const links = readLinks(v.links).flatMap((k) => options.find((l) => linkKey(l) === k)?.title ?? []);
    return (
      <div className="hc-rq-reviews">
        <ReviewPart
          title="The Job"
          onEdit={() => go(0)}
          rows={[
            { label: 'Name', value: v.title },
            { label: 'Kind of Work', value: listJoin(kindsIn(v)) },
            links.length > 0 && { label: 'Linked To', value: listJoin(links) },
            !!v.description?.trim() && { label: 'Details', value: v.description, wide: true },
            added.length > 0 && { label: 'Added', value: listJoin(added) },
            ...factsIn(v).map((f) => ({ label: f.q, value: f.a })),
          ]}
        />
        <ReviewPart
          title="Vendors and Timing"
          onEdit={() => go(1)}
          rows={[
            { label: 'Handled By', value: byAgent(v) ? 'Your agent' : 'You' },
            { label: 'Goes To', value: listJoin([...to, ...(found > 0 ? [`${plural(found, 'new vendor')} your agent finds`] : [])]) },
            { label: 'What Matters Most', value: readTop(v.top).map((t, i) => `${i + 1}. ${t}`).join(', ') },
            { label: 'Priority', value: v.priority },
            { label: 'Want Project Completed By', value: v.needBy ? shortDay(v.needBy) : 'No date set' },
            { label: 'Get Quotes Within', value: windowText(windowIn(v)) },
            !!home && { label: 'When You’re Home', value: homeTimesText(home).map((h) => <span key={h} className="hc-rq-home">{h}</span>) },
            !!shownIn(v, 'budget') && { label: 'Budget · Only You See This', value: shownIn(v, 'budget') },
            !!shownIn(v, 'visit') && { label: 'Before They Visit', value: shownIn(v, 'visit') },
            (!!x.notes.trim() || x.attachments.length > 0) && { label: 'Notes and Files', value: [x.notes.trim(), x.attachments.length > 0 && plural(x.attachments.length, 'file')].filter(Boolean).join(' · ') },
          ]}
        />
      </div>
    );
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
      field: { kind: 'custom', render: (value, onChange, v, error, set) => <KindChips v={v} value={value} error={error} onChange={onChange} set={set!} /> },
    },
    {
      key: 'ownKind',
      label: 'What Kind of Work',
      section: 'what',
      showIf: (v) => readList(v.category).includes(OTHER),
      missingText: 'Say what kind of work it is, or take Other off.',
      validate: (x) => (ownKinds(x).length ? undefined : 'Say what kind of work it is, or take Other off.'),
      field: { kind: 'custom', render: (value, onChange, _v, error) => <Input label="What Kind of Work" required autoFocus={!start.ownKind} placeholder="e.g. Chimney sweep" helper="More than one? Put a comma between them." value={value} error={error} onValueChange={onChange} /> },
    },
    carrier('autoKind'),
    carrier('kindOff'),
    {
      key: 'description',
      label: 'Details',
      section: 'what',
      optional: true,
      field: { kind: 'custom', render: (value, onChange, v, _e, set) => <Input label="Details" type="multiline" rows={4} placeholder="e.g. Warm air from the upstairs vents since yesterday. The unit outside is running." value={value} onValueChange={(x) => (onChange(x), suggest(v, set, `${v.title} ${x}`))} /> },
    },
    { key: 'media', label: 'Photos, Video and Sound', section: 'what', optional: true, field: { kind: 'custom', render: (value, onChange) => <MediaField value={value} onChange={onChange} jobId={saved?.id} /> } },
    { key: 'links', label: 'Links', section: 'links', optional: true, field: { kind: 'custom', render: (value, onChange, v) => <LinksField value={value} onChange={onChange} options={options} words={`${v.title} ${v.description}`} /> } },
    {
      key: 'ask',
      label: 'Questions From Your Agent',
      section: 'ask',
      optional: true,
      showIf: (v) => (editing ? !!start.answers : !paused || !!v.answers) && homeQuestions(aboutIn(v), readAnswers(v.answers)).length > 0,
      field: {
        kind: 'custom',
        render: (_value, _onChange, v, _e, set) => (
          <AgentAsks
            about={aboutIn(v)}
            answers={readAnswers(v.answers)}
            wanted={asksYou(v)}
            onWant={() => set?.('agentIdeas', '1')}
            onAnswer={(id, a) => {
              const { [id]: _was, ...rest } = readAnswers(v.answers);
              const next = a ? { ...rest, [id]: a } : rest;
              set?.('answers', Object.keys(next).length ? JSON.stringify(next) : '');
            }}
          />
        ),
      },
    },
    ...['answers', 'agentIdeas', 'ownPriority', 'priorityWhy', 'asks'].map(carrier),
    { key: 'top', label: 'What Matters Most', section: 'top', optional: editing && !start.top, missingText: topMissing, validate: topError, field: { kind: 'custom', render: (value, onChange, _v, error) => <WhatMatters value={value} onChange={onChange} error={error} /> } },
    {
      key: 'agent',
      label: 'Who Handles It',
      section: 'who',
      showIf: sent,
      field: {
        kind: 'custom',
        render: (value, onChange, _v, _e, set) => (
          <WhoHandles value={value} paused={paused} onChange={(x) => (onChange(x), set?.('vendors', ''))} />
        ),
      },
    },
    { key: 'count', label: 'How Many Quotes', section: 'who', showIf: (v) => sent() && byAgent(v) && already.length < MAX_QUOTES, field: { kind: 'custom', render: (value, onChange) => <ChoiceChips label="How Many Quotes" options={COUNTS.filter((n) => Number(n) >= already.length)} value={value} onChange={onChange} other={false} keep /> } },
    {
      key: 'vendors',
      label: 'Vendors',
      section: 'who',
      showIf: sent,
      optional: (v) => editing || byAgent(v) || tickedIn(v).length > 0,
      missingText: 'Pick at least one vendor to ask.',
      field: { kind: 'custom', render: (_value, _onChange, v, error, set) => <VendorsField v={v} set={set!} error={error} fresh={fresh} already={already} /> },
    },
    carrier('asked'),
    carrier('off'),
    carrier('picked'),
    { key: 'priority', label: 'Priority', section: 'when', field: { kind: 'custom', render: (value, onChange, v, _e, set) => <PriorityButtons value={value} onChange={(x) => (onChange(x), set?.('ownPriority', '1'), set?.('priorityWhy', ''))} help={v.priorityWhy && `Your agent set this to High because ${v.priorityWhy}. Change it if that’s not right.`} chips /> } },
    { key: 'needBy', label: 'Want Project Completed By', section: 'when', optional: true, field: { kind: 'custom', render: (value, onChange, v) => (
      <div className="hc-rq-due">
        <DueChips value={value} onChange={onChange} short label="Want Project Completed By" />
        {!editing && !value && urgentFact(factsIn(v)) && (
          <Button variant="link" size="small" className="hc-rq-more" onClick={() => onChange(addDays(TODAY, 2))}>
            {`It can’t wait long: ask for ${shortDay(addDays(TODAY, 2))}`}
          </Button>
        )}
      </div>
    ) } },
    { key: 'home', label: 'When You’re Home', section: 'when', optional: true, field: { kind: 'custom', render: (value, onChange) => <HomeTimesField value={value} onChange={onChange} /> } },
    ...windowFields({ section: 'when', showIf: sent }),
    { key: 'usual', label: 'Usual Choices', section: 'when', optional: true, showIf: () => !editing, field: { kind: 'custom', render: (_value, _onChange, v) => <UsualChoices v={v} /> } },
    { key: 'budget', label: 'Budget', section: 'more', optional: true, showIf: open('budget'), field: { kind: 'custom', render: (value, onChange, v, _e, set) => <Block k="budget" values={v} set={set}><Input label="Budget" placeholder="e.g. Up to $300" value={value} onValueChange={onChange} /></Block> } },
    { key: 'visit', label: 'Before They Visit', section: 'more', optional: true, showIf: open('visit'), field: { kind: 'custom', render: (value, onChange, v, _e, set) => <Block k="visit" values={v} set={set}><Input label="Before They Visit" type="multiline" rows={2} placeholder="Parking, pets, stairs, tight spaces. Leave out gate codes: you share those once you’ve booked." value={value} onValueChange={onChange} /></Block> } },
    { key: 'extras', label: 'Notes & Files', section: 'more', optional: true, showIf: open('extras'), field: { kind: 'custom', render: (value, onChange, v, _e, set) => <Block k="extras" label="Notes & Files" values={v} set={set}><NotesAndAttachments value={value} onChange={onChange} /></Block> } },
    { key: 'more', label: 'Add Details', section: 'more', optional: true, field: { kind: 'custom', render: (_value, onChange, v) => <details.Chips values={v} onChange={onChange} /> } },
    ...(editing
      ? []
      : ([
          { key: 'review', label: 'Your Request', section: 'review', optional: true, field: { kind: 'custom', render: (_value, _onChange, v, _e, _set, go) => review(v, go!) } },
          {
            key: 'askThem',
            label: 'Questions for Vendors',
            section: 'asks',
            optional: true,
            field: {
              kind: 'custom',
              render: (_value, _onChange, v, _e, set) => {
                const asks = readAsks(v.asks);
                const wanted = byAgent(v) || !!v.agentIdeas;
                return (
                  <div className="hc-rq-asks">
                    <QuestionPicker ideas={wanted ? ideasIn(v) : []} value={asks} onChange={(p) => set?.('asks', JSON.stringify({ ...asks, ...p, mine: true }))} />
                    {!wanted && !paused && (
                      <Button variant="tertiary" size="small" leadingIcon="agent" className="hc-rq-more" onClick={() => set?.('agentIdeas', '1')}>
                        Get Ideas From My Agent
                      </Button>
                    )}
                  </div>
                );
              },
            },
          },
        ] satisfies FormDialogField[])),
  ];

  if (sending) return <AgentPreloader asked={sending.asked} questions={sending.questions} onDone={() => onSent?.(sending.id, params)} />;
  const send = (v: V, questions: string[]) => {
    const j = persist(v, 'finding', questions);
    if (byAgent(v)) setSending({ id: j.id, asked: askedCount(v, tickedIn(v)), questions: questions.length });
    else onSent?.(j.id, params);
  };
  return (
    <>
    <FormDialog
      title={editing ? 'Edit Request' : 'Request Quotes'}
      titleAside={!editing && saved?.stage === 'draft' ? <StatusPill label="Draft" tone="neutral" /> : undefined}
      description={task && !editing ? `For your task ${task.ref} · ${task.title}` : undefined}
      submitLabel={editing ? 'Save Changes' : 'Request Quotes'}
      width="wide"
      sections={SECTIONS}
      sectionsLayout="cards"
      steps={editing ? undefined : STEPS}
      onStep={onStep}
      fields={fields}
      values={start}
      summary={(v, step) => summary(v, editing, project && changeLines(start, v).length ? vendorsToTell(project).length : 0, step, asksYou(v) ? homeQuestions(aboutIn(v), readAnswers(v.answers)).filter((x) => !readAnswers(v.answers)[x.id]).length : 0)}
      extraAction={editing ? undefined : { label: 'Save Draft', variant: 'secondary', onClick: (v) => (persist(v, 'draft'), onDraft?.()) }}
      onSave={(v) => {
        // Booking isn't open where this home is yet (?state=not-open): the waitlist
        if (params.get('state') === 'not-open') return (onClose(), navigate(screenPath('C55')));
        if (editing) return saveChanges(v);
        send(v, picked(readAsks(v.asks)));
      }}
      onCancel={onClose}
    />
    </>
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
  // (not on the pro's pages, where ?request= is the request they were sent)
  const asked = pathname.startsWith('/pro/') ? null : query.get('request');
  useEffect(() => {
    if (asked == null) return;
    // One that's been sent has its own page
    const out = getOwnerJob(new URLSearchParams(asked).get('job'));
    if (out && out.stage !== 'draft') return void navigate(quotePath(out.id, 'jobs'), { replace: true });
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
