import { useEffect, useState } from 'react';
import { Icon } from '../../../components/Icon/Icon';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { screenPath } from '../../prototype/journeys';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { usePropertyAddress } from '../../prototype/homeNickname';
import { homeTab, propertyCrumb } from './_home-links';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { CreditsMeter } from '../../../components/CreditsMeter/CreditsMeter';
import { formatIsoDate, MONTHS_SHORT, toIsoDate } from '../../../components/DatePicker/DatePicker';
import { Input } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { Select } from '../../../components/Select/Select';
import { Upload } from '../../../components/Upload/Upload';
import { findPlanTask } from './_saved-tasks';
import { taskSteps, useTasks, type Task } from './_tasks';
import { loadAddedItems, homeItemsFor, placesOf } from './_items';
import { homeItems, itemRooms, systems, type HomeItem, type PlanTaskDetail } from '../../data/sample';
import { jobIconKind, TaskIcon } from './_task-icon';
import { MediaAttachments, PhotoDialog, SoundDialog, VideoDialog, type MediaKind, type MediaPhoto, type MediaSound, type MediaVideo } from './_media-dialogs';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { useDemoActions } from '../../prototype/DemoTools';
import { useNewUser } from '../../prototype/newUser';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { addTenantRequest, requestTitle } from '../../prototype/tenantRequests';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { useTenantBack } from './_tenant-back';
import { homeTimesParam, taskOrigin } from './_finding-pros';
import { getOwnerJob, getOwnerJobs, removeOwnerJob, saveOwnerJob, type OwnerJobStage } from '../../prototype/ownerJobs';
import { loadJobMedia, saveJobMedia } from '../../prototype/jobMedia';
import { ThreeMonthPicker } from './_three-month-picker';
import './C13-request-a-service.css';
import { useCompanyName } from '../../prototype/portfolio';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { plural, listJoin } from '../../format';
import { knownVendors } from './_known-vendors';

const TENANT_VARIANT = 'Report an issue (tenant mode)';

const URGENCY = ['This week (your preference)', 'Today', 'Within 2 weeks'];
const CATEGORIES = ['Plumbing', 'HVAC', 'Electrical', 'Appliances', 'Pests', 'Locks'];

/**
 * Review change: the New job page's Timing step (from Plan). "When do you need it by?" shows three months of calendar
 * at a time (_three-month-picker.tsx; was a date field with a dropdown calendar, before that four buttons: Today, This week, In 2 weeks, Pick a date; before that an Urgency dropdown); "When
 * are you usually home?" (optional, any of four); a summary line under it all. The quote time stays at 24 hours (its
 * More options choice was removed).
 */
const HOME_TIMES = ['Mornings', 'Afternoons', 'Evenings', 'Weekends'];
/** A Plan task's due ("Dec 3 · every 12 months") as YYYY-MM-DD; '' when overdue. The plan runs Nov 2026 to Apr 2027. */
function dueIso(due: string) {
  const m = /^([A-Z][a-z]{2}) (\d{1,2})\b/.exec(due);
  const mi = m ? MONTHS_SHORT.indexOf(m[1]) : -1;
  return m && mi >= 0 ? toIsoDate(new Date(mi >= 10 ? 2026 : 2027, mi, Number(m[2]))) : '';
}
/** "2026-12-03" → "Dec 3" */
const shortDate = (iso: string) => formatIsoDate(iso).replace(/, \d{4}$/, '');
/** Quote time (the quoteWindow index: 0 = 24 hours, 1 = 12 hours, 2 = 48 hours) as "Quotes …"; the search starts 9 AM */
const QUOTES_BY = ['by 9 AM tomorrow', 'by 9 PM today', 'by 9 AM in 2 days'];

const items = [
  ...systems
    .filter((s) => s.id !== 'pool-pump')
    .map((s) => ({ id: s.id, title: s.name, description: `${s.model} · ${s.age}` })),
  { id: 'not-sure', title: 'Not sure', description: 'Describe it and your agent will work it out' },
];
const NOT_SURE = 'not-sure';

/**
 * Review change: on the New job page (?from=jobs) "Which item?" is two dropdowns: the room first (the places on Systems and
 * appliances that have items, A to Z, then Not sure), then the items in that room (then Something else). The item list is
 * greyed out until a room is picked and clears when the room changes. The picked item shows under them (icon, name, model,
 * age, where).
 */
const ROOM_NOT_SURE = 'not-sure';
const ITEM_OTHER = 'other';
// Review change: the rooms and items include the ones added on Add an item (_items.ts); a new homeowner has only theirs
const pickRoomsFor = (list: HomeItem[]) => [...new Set(list.flatMap(placesOf))].sort((a, b) => a.localeCompare(b));
const roomItemsFor = (list: HomeItem[], room: string) =>
  list.filter((i) => placesOf(i).includes(room)).sort((a, b) => a.name.localeCompare(b.name));

function PickedItem({ item }: { item: HomeItem }) {
  return (
    <div className="hc-c13-picked">
      <span className="hc-c13-picked__icon" aria-hidden>
        <TaskIcon kind={item.icon} />
      </span>
      <span className="hc-c13-picked__text">
        <span className="hc-medium-semibold">{item.name}</span>
        <span className="hc-small hc-muted">
          {item.installed ? `${item.model} · ${2025 - item.installed} years · ${item.where}` : `${item.model} · ${item.where}`}
        </span>
      </span>
    </div>
  );
}

/**
 * Review change: the New job page is three numbered steps, filled in from the top: 1 Which item?, 2 What's happening?,
 * 3 Timing (urgency, quote window). A step is greyed out and can't be used (inert) until the one above it is done; a done
 * step's number turns into a check. Continue with the agent stays disabled until steps 1 and 2 are done (3 has defaults).
 */
/**
 * Review change: Continue with the agent on the New job page shows this preloader for 4 seconds, then opens Outreach
 * progress (C48): a dimmed page, a card with a spinner, "Your agent is on it" and three steps that tick off as it goes.
 */
const PRELOAD_MS = 4000;
function AgentPreloader({ itemName, onDone }: { itemName?: string; onDone: () => void }) {
  const steps = ['Reading what you wrote', itemName ? `Checking the records for ${itemName}` : 'Checking your home’s records', 'Getting your questions ready'];
  const [at, setAt] = useState(0);
  useEffect(() => {
    const ticks = steps.slice(1).map((_, i) => window.setTimeout(() => setAt(i + 1), ((i + 1) * PRELOAD_MS) / steps.length));
    const done = window.setTimeout(onDone, PRELOAD_MS);
    return () => [...ticks, done].forEach((t) => window.clearTimeout(t));
    // Deliberately runs once: the timers start when the preloader opens
  }, []);
  return (
    <div className="hc-c13-preload">
      <div className="hc-c13-preload__card" role="status" aria-live="polite">
        <span className="hc-c13-preload__spinner" aria-hidden />
        <div className="hc-c13-preload__text">
          <p className="hc-large-bold">Your agent is on it</p>
          <p className="hc-small hc-muted">This takes a few seconds.</p>
        </div>
        <ol className="hc-c13-preload__steps">
          {steps.map((s, i) => (
            <li key={s} className={i < at ? 'is-done' : i === at ? 'is-current' : undefined}>
              <span className="hc-c13-preload__mark" aria-hidden>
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

/** What's happening? written from a Plan task, for the pro: the task, when, what it involves, the part, the plan's estimate */
const lcFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
function taskBrief(t: PlanTaskDetail) {
  const when = t.due.split(' · ').map((p, i) => (i === 0 && !/^Overdue/.test(p) ? `due ${p}` : lcFirst(p))).join(', ');
  return [
    `${t.title}, from my maintenance plan (${when}).`,
    `What it involves:\n${t.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
    t.part && `Part: ${t.part.name}, ${t.part.price}.`,
    `Plan estimate: ${lcFirst(t.time)}; ${t.cost}.`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

/** Review change: What's happening? written from one of your own tasks (Request Quotes): when it's due, its steps, its notes and
 *  what you expect it to cost */
function ownTaskBrief(t: Task, steps: string[]) {
  return [
    `${t.title}${t.due ? `, due ${shortDate(t.due)}` : ''}.`,
    steps.length > 0 && `What it involves:\n${steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
    t.notes,
    t.amount != null && `I expect it to cost about $${t.amount}.`,
  ]
    .filter(Boolean)
    .join('\n\n');
}

function StepHead({ n, of = 3, title, done, locked, hint }: { n: number; of?: number; title: string; done: boolean; locked: boolean; hint: string }) {
  return (
    <div className="hc-c13-step__head">
      <span className={`hc-c13-step__num${done ? ' hc-c13-step__num--done' : ''}`} aria-hidden>
        {done ? '✓' : n}
      </span>
      <div className="hc-c13-step__title">
        <h2 className="hc-large-bold">
          <span className="hc-visually-hidden">{`Step ${n} of ${of}: `}</span>
          {title}
        </h2>
        {locked && <p className="hc-small hc-muted">{hint}</p>}
      </div>
    </div>
  );
}

/**
 * C13 Request a service — Figma mobile 216:18644, web 216:19860 (J1 Request quotes step 2).
 * Variant "Report an issue (tenant mode)" — Figma mobile 272:34220, web 272:35171 (Tenant journey step 4).
 */
export default function RequestAService({ variant }: ScreenProps) {
  return variant === TENANT_VARIANT ? <TenantReport /> : <HomeownerRequest />;
}

function HomeownerRequest() {
  const { device } = usePrototype();
  const flow = useFlow();
  const [params, setParams] = useSearchParams();
  // Review change: New Job on My jobs opens this page (?from=jobs) instead of a dialog over My jobs: titled New job,
  // under My jobs (breadcrumb, menu), "What's happening?" starts empty and must be filled in, Continue with the agent
  // starts the request (C48 Outreach progress) and Cancel goes back to My jobs. In the Request quotes journey it's
  // unchanged (New request, the sample description, Continue = next step).
  // Review change: the Plan page's New job opens it too (?from=plan): breadcrumb Plan / New job, Cancel back to Plan
  const fromPlan = params.get('from') === 'plan';
  // Review change: New project on a property's Plan or Projects tab (?prop=plan|jobs) sits under that property:
  // breadcrumb Properties / <property> / New project, the Property menu item, and Cancel back to the tab
  const fromProp = params.get('prop') === 'plan' ? 'plan' : params.get('prop') === 'jobs' ? 'jobs' : null;
  const propName = usePropertyAddress();
  const navigate = useNavigate();
  const fromJobsParam = params.get('from') === 'jobs' || fromPlan;
  // Review change: Hire a pro on a Plan task (C12, ?task=<id>) opens this page as a New job filled in from the task:
  // the item's room and the item picked, and What's happening? written out (the task, when it's due, the steps, the part,
  // the plan's time and cost). Breadcrumb Plan (or Home) / <task> / New job; Cancel and back return to the task.
  // Review change: a saved item's task (_saved-tasks.ts) too
  const taskId = params.get('task');
  const planTask = findPlanTask(taskId);
  // Review change: one of your own tasks (Request Quotes) opens it the same way, filled in from that task
  const { all: allTasks, fresh: tasksFresh } = useTasks();
  const ownTask = !planTask && taskId ? allTasks.find((t) => t.id === taskId) : undefined;
  const ownSteps = ownTask ? taskSteps(tasksFresh, ownTask.id) : [];
  const task: PlanTaskDetail | undefined =
    planTask ??
    (ownTask && { title: ownTask.title, kind: 'Pro', item: ownTask.system, due: '', time: '', cost: '', steps: ownSteps, safety: '', camera: '' });
  const taskItemName = task?.item.split(' · ')[0] ?? '';
  // Review change: the new homeowner (New homeowner on the shortcuts panel) has added no items, so there's nothing to
  // pick: Which item? is just Not sure (was the demo homeowner's AC / heat pump · Trane XR14 · 14 years and Water heater
  // · Rheem · 6 years), with "You haven’t added any items yet." above it. The New job page's Room and Item dropdowns
  // (which listed the demo's rooms and items) become the same Not sure card, already picked. From a task (Hire a pro)
  // the item shows its type only, with no model, age or place.
  const fresh = useNewUser() === 'homeowner';
  // Review change: the items added on Add an item (_items.ts) can be picked too; a new homeowner who has added some
  // gets the Room and Item dropdowns (and the item cards) like everyone else
  const homeList = homeItemsFor(fresh);
  const added = loadAddedItems(fresh);
  const noItems = fresh && added.length === 0;
  const pickRooms = pickRoomsFor(homeList);
  const roomItems = (r: string) => roomItemsFor(homeList, r);
  // A saved item's task ("<item id>~<task>") is about that item
  const taskItemId = taskId?.includes('~') ? taskId.split('~')[0] : null;
  const taskHome = !task ? undefined : taskItemId ? homeList.find((i) => i.id === taskItemId) : !fresh ? homeItems.find((i) => i.name.toLowerCase() === taskItemName.toLowerCase()) : undefined;
  // Review change: from a task the item card has no step title, so the other steps are 1 and 2 of 2
  const stepOf = task ? 2 : 3;
  const stepN = (n: number) => (task ? n - 1 : n);
  const origin = taskOrigin(params);
  // The New job form (numbered steps, dropdowns) is used from My jobs and from a task
  const fromJobs = fromJobsParam || !!task;
  // Review change: ?state=not-open: booking isn't open where this home is yet (Flagstaff), so Continue opens the booking
  // waitlist (C55) instead of the agent reaching out to pros (C48)
  const notOpen = params.get('state') === 'not-open';
  // Review change: the reworked Timing step is for a New job started from Plan (the Plan page's New job or a task);
  // New job from My jobs keeps its Urgency and Quote window dropdowns
  const planTiming = fromPlan || !!task;
  // Review change: a saved job (?job=<id>, prototype/ownerJobs.ts) opens with what was entered: a draft from My jobs, or
  // New job again from the breadcrumb of a job's later pages
  const savedJob = fromJobs ? getOwnerJob(params.get('job')) : undefined;
  const [jobId, setJobId] = useState(savedJob?.id);
  // Just started from a task (Request Quotes): only its description is written yet; the place and date come from the task
  const kept = savedJob && !savedJob.unsaved ? savedJob : undefined;
  const [item, setItem] = useState(fresh ? NOT_SURE : 'ac');
  // The new homeowner only has their added items and Not sure to pick; everyone else the sample systems, then theirs
  const addedCards = added.map((i) => ({ id: i.id, title: i.name, description: i.model === 'Not added' ? i.where : `${i.model} · ${i.where}` }));
  const pickItems = [...(fresh ? [] : items.filter((i) => i.id !== NOT_SURE)), ...addedCards, ...items.filter((i) => i.id === NOT_SURE)];
  const shownItem = item;
  const noItemsLine = noItems && <p className="hc-small hc-muted">You haven’t added any items yet.</p>;
  // Review change: a Plan task with a date starts with the date set to when it's due (today when that's already past, as
  // the calendar starts today); otherwise no date until you pick one
  const taskDueIso = ownTask ? ownTask.due ?? '' : task ? dueIso(task.due) : '';
  const todayIso = toIsoDate(new Date());
  const [needBy, setNeedBy] = useState(kept ? kept.needBy : taskDueIso && taskDueIso < todayIso ? todayIso : taskDueIso);
  const [needByError, setNeedByError] = useState<string | undefined>();
  // Review change: the home times come back from the URL (?home=) when you return here from a later page
  const [homeTimes, setHomeTimes] = useState<string[]>(() => HOME_TIMES.filter((h) => homeTimesParam(params).includes(h.toLowerCase())));
  // Review change: the form starts blank for everyone (What's happening? empty, the sample answer as its placeholder);
  // in the Request quotes journey the sample answer is the helper menu's Homeowner Demo fill-in
  const [details, setDetails] = useState(savedJob ? savedJob.description : ownTask ? ownTaskBrief(ownTask, ownSteps) : task ? taskBrief(task) : '');
  const [detailsError, setDetailsError] = useState<string | undefined>();
  useDemoActions(
    fromJobs
      ? []
      : [{ label: 'Homeowner Demo', onClick: () => setDetails('Warm air from the upstairs vents since yesterday. The unit outside is running.') }],
  );
  // Review change: the new homeowner's New job starts on Not sure (they have no rooms with items to pick from)
  // Review change: New Job on a room's page (C64, ?room=<name>) starts with that room, when it has items to pick
  const roomParam = pickRooms.includes(params.get('room') ?? '') ? params.get('room')! : '';
  // Review change: New Project on an appliance's Upcoming tab (C23, ?item=<id>) starts with that appliance and its room
  const paramItem = !task && !savedJob && params.get('item') ? homeList.find((i) => i.id === params.get('item')) : undefined;
  const [room, setRoom] = useState(
    kept ? kept.room : task ? (taskHome ? itemRooms(taskHome)[0] ?? ROOM_NOT_SURE : ROOM_NOT_SURE) : paramItem ? itemRooms(paramItem)[0] ?? roomParam : noItems ? ROOM_NOT_SURE : roomParam,
  );
  const [roomItem, setRoomItem] = useState(kept ? kept.roomItem : taskHome?.id ?? paramItem?.id ?? '');
  const [roomError, setRoomError] = useState<string | undefined>();
  const [itemError, setItemError] = useState<string | undefined>();
  // Review change: on the New job page Add photo / Add video / Record sound open dialogs (_media-dialogs.tsx); what was
  // added is listed under the buttons with Remove. Optional. Mobile gets Add video too. The journey step's buttons stay as they were.
  // Review change: a saved draft comes back with its photos, video and sound; the photo and video files load from this
  // browser's IndexedDB (prototype/jobMedia.ts) and show once they're read
  const [photos, setPhotos] = useState<MediaPhoto[]>(() => savedJob?.photos?.map((ph, i) => ({ id: `saved-${i}`, name: ph.name })) ?? []);
  const [video, setVideo] = useState<MediaVideo | undefined>(() =>
    savedJob?.video ? { name: savedJob.video.name, seconds: savedJob.video.seconds, size: savedJob.video.size } : undefined,
  );
  const [sound, setSound] = useState<MediaSound | undefined>(savedJob?.sound);
  const savedJobId = savedJob?.id;
  useEffect(() => {
    if (!savedJobId) return;
    let live = true;
    loadJobMedia(savedJobId).then((files) => {
      if (!live) return;
      setPhotos((ps) => ps.map((ph) => (ph.id.startsWith('saved-') && !ph.url && files[`photo-${ph.id.slice(6)}`] ? { ...ph, url: files[`photo-${ph.id.slice(6)}`] } : ph)));
      if (files.video) setVideo((v) => (v && !v.url ? { ...v, url: files.video } : v));
    });
    return () => {
      live = false;
    };
  }, [savedJobId]);
  const [media, setMedia] = useState<MediaKind | null>(null);
  const closeMedia = () => setMedia(null);
  const removeMedia = (kind: MediaKind) => (kind === 'photo' ? setPhotos([]) : kind === 'video' ? setVideo(undefined) : setSound(undefined));
  const mediaButtons = (
    <>
      <Button variant="secondary" onClick={() => setMedia('photo')}>
        Add photo
      </Button>
      <Button variant="secondary" onClick={() => setMedia('video')}>
        Add video
      </Button>
      <Button variant="secondary" onClick={() => setMedia('sound')}>
        Record sound
      </Button>
    </>
  );
  const mediaList = <MediaAttachments photos={photos} video={video} sound={sound} onRemove={removeMedia} />;
  const mediaDialog =
    media === 'photo' ? (
      <PhotoDialog photos={photos} onSave={(p) => (setPhotos(p), closeMedia())} onCancel={closeMedia} />
    ) : media === 'video' ? (
      <VideoDialog video={video} onSave={(v) => (setVideo(v), closeMedia())} onCancel={closeMedia} />
    ) : media === 'sound' ? (
      <SoundDialog sound={sound} onSave={(s) => (setSound(s), closeMedia())} onCancel={closeMedia} />
    ) : null;
  const toTask = () => flow.go('C12', `?task=${taskId}${origin.carry}`);
  // Review change: a project just made from a task (Request Quotes, ?made=1) that's cancelled before Save draft is
  // taken away, so it comes off the task's links and Request Quotes is offered again
  const madeFromTask = params.get('made') === '1';
  const toJobs = () => {
    if (madeFromTask && jobId && !saved) removeOwnerJob(jobId);
    return task ? toTask() : fromProp ? navigate(homeTab(fromProp)) : fromPlan ? flow.go('C11') : flow.go('C40', '?view=quotes');
  };
  const continueWithAgent = () => {
    if (!fromJobs) return notOpen ? flow.go('C55') : flow.goNext();
    const noRoom = !room;
    const noItem = !!room && room !== ROOM_NOT_SURE && !roomItem;
    const noDetails = !details.trim();
    setRoomError(noRoom ? 'Choose a room.' : undefined);
    setItemError(noItem ? 'Choose an item.' : undefined);
    setDetailsError(noDetails ? 'Describe what’s happening.' : undefined);
    const noDate = planTiming && !needBy;
    setNeedByError(noDate ? 'Choose a date.' : undefined);
    const noOne = choosing && !askPros.length;
    setAskError(noOne ? 'Pick at least one vendor to ask.' : undefined);
    if (noRoom || noItem || noDetails || noDate || noOne) return;
    if (notOpen) return flow.go('C55');
    setPreloading(true);
  };
  const [preloading, setPreloading] = useState(false);
  // Review change: who gets the request: the vendors the agent recommends, or the ones you pick yourself
  const vendors = knownVendors(fresh);
  const [choosing, setChoosing] = useState(!!savedJob?.askPros?.length);
  const [askPros, setAskPros] = useState<string[]>(savedJob?.askPros ?? []);
  const [askError, setAskError] = useState<string | undefined>();
  const toggleAsk = (name: string) => {
    setAskError(undefined);
    setAskPros((a) => (a.includes(name) ? a.filter((x) => x !== name) : [...a, name]));
  };
  const whoToAsk = (
    <>
      <h2 id="hc-c13-who" className="hc-large-bold">
        Who should we ask?
      </h2>
      <div role="radiogroup" aria-labelledby="hc-c13-who" className="hc-c13-options">
        <OptionCard role="radio" aria-checked={!choosing} icon="agent" title="Vendors Your Agent Recommends" description="Checked pros near you who do this kind of work" selected={!choosing} onClick={() => (setChoosing(false), setAskError(undefined))} />
        <OptionCard role="radio" aria-checked={choosing} icon="users" title="Vendors I Choose" description="Only the ones you pick get your request" selected={choosing} onClick={() => setChoosing(true)} />
      </div>
      {choosing && (
        <>
          <ChipGroup role="group" aria-label="Vendors to ask">
            {vendors.map((v) => (
              <Chip key={v.name} aria-pressed={askPros.includes(v.name)} selected={askPros.includes(v.name)} title={`${v.trade} · ${v.note}`} onClick={() => toggleAsk(v.name)}>
                {v.name} · {v.trade}
              </Chip>
            ))}
          </ChipGroup>
          {askError ? (
            <p className="hc-small hc-task-field__error" role="alert">
              {askError}
            </p>
          ) : (
            <p className="hc-small hc-muted">{askPros.length ? `${plural(askPros.length, 'vendor')} picked. ` : ''}You can add a vendor who isn’t listed once the request is sent.</p>
          )}
        </>
      )}
    </>
  );
  const inRoom = room && room !== ROOM_NOT_SURE ? roomItems(room) : [];
  const step1Done = room === ROOM_NOT_SURE || (!!room && !!roomItem);
  const step2Done = step1Done && !!details.trim();
  // Review change: Timing shows a check once 1 and 2 are done and a date is picked
  const step3Done = planTiming && step2Done && !!needBy;
  const locked2 = fromJobs && !step1Done;
  const locked3 = fromJobs && !step2Done;
  const stepClass = (locked: boolean) => `hc-c13-step${locked ? ' hc-c13-step--locked' : ''}`;
  const HINT2 = 'Pick the room and item first.';
  const HINT3 = 'Describe what’s happening first.';
  const picked = inRoom.find((i) => i.id === roomItem);
  const preloader = preloading && (
    <AgentPreloader
      itemName={picked?.name ?? (taskItemName || undefined)}
      onDone={() => {
        const j = persist('finding');
        // Review change (project page): the new request opens on its quote page (was Finding pros, C48),
        // under where it was started: a property's Quotes, its task, Tasks, the Dashboard or Projects
        const from = params.get('from');
        const via = fromProp === 'jobs' || from === 'property' ? 'property' : taskId ? `plan&task=${taskId}` : fromPlan || fromProp === 'plan' ? 'plan' : from === 'home' ? 'home' : 'jobs';
        navigate(`${screenPath('C18')}?job=${j.id}&from=${via}&via=quotes&view=quote`, { replace: true });
      }}
    />
  );
  // Review change: from a Plan task the item is already known, so step 1 shows it without the Room and Item dropdowns.
  // A task whose item isn't on Systems and appliances (Electrical) shows its name and what it covers.
  const taskItem = task && (
    <div className="hc-c13-pick">
      {taskHome ? (
        <PickedItem item={taskHome} />
      ) : (
        <div className="hc-c13-picked">
          <span className="hc-c13-picked__icon" aria-hidden>
            <TaskIcon kind={jobIconKind(taskItemName)} />
          </span>
          <span className="hc-c13-picked__text">
            <span className="hc-medium-semibold">{taskItemName}</span>
            {/* Review change: no description for the new homeowner (it's the demo homeowner's, e.g. "Rheem 50 gal, 6 years old") */}
            {!fresh && <span className="hc-small hc-muted">{task.item.split(' · ').slice(1).join(' · ')}</span>}
          </span>
        </div>
      )}
    </div>
  );
  // Review change: the new homeowner gets the Not sure card (picked) instead of the Room and Item dropdowns
  const freshPicker = noItems && (
    <div className="hc-c13-pick">
      {noItemsLine}
      <div role="radiogroup" aria-label="Which item?" className="hc-c13-options">
        {pickItems.map((i) => (
          <OptionCard
            key={i.id}
            role="radio"
            aria-checked={room === ROOM_NOT_SURE}
            icon="home"
            title={i.title}
            description={i.description}
            selected={room === ROOM_NOT_SURE}
            onClick={() => setRoom(ROOM_NOT_SURE)}
          />
        ))}
      </div>
    </div>
  );
  const roomPicker = taskItem || freshPicker || (
    <div className="hc-c13-pick">
      <Select
        label="Room" required
        placeholder="Choose a room"
        options={[...pickRooms.map((r) => ({ value: r, label: r })), { value: ROOM_NOT_SURE, label: 'Not sure' }]}
        value={room}
        onValueChange={(v) => {
          setRoom(v);
          setRoomItem('');
          setRoomError(undefined);
          setItemError(undefined);
        }}
        error={roomError}
      />
      {room !== ROOM_NOT_SURE && (
        <Select
          label="Item" required
          placeholder={room ? 'Choose an item' : 'Choose a room first'}
          options={[...inRoom.map((i) => ({ value: i.id, label: i.name })), ...(room ? [{ value: ITEM_OTHER, label: 'Something else' }] : [])]}
          value={roomItem}
          onValueChange={(v) => {
            setRoomItem(v);
            setItemError(undefined);
          }}
          disabled={!room}
          error={itemError}
        />
      )}
      {picked && <PickedItem item={picked} />}
    </div>
  );
  const [urgency, setUrgency] = useState(savedJob?.urgency ?? 0);
  const [quoteWindow, setQuoteWindow] = useState(savedJob?.quoteWindow ?? 0);
  const [saved, setSaved] = useState(false);
  // Review change: Save draft and Continue with the agent save the job for the visit (prototype/ownerJobs.ts), so it's
  // listed on My jobs, Home and Plan. A job already started keeps its stage when saved as a draft again.
  const base = task ? `task=${taskId}${origin.carry}` : fromPlan ? 'from=plan' : 'from=jobs';
  const homeKeys = homeTimes.map((h) => h.toLowerCase());
  const persist = (stage: OwnerJobStage) => {
    const prev = getOwnerJob(jobId ?? null);
    const itemName = taskItemName || picked?.name || '';
    const j = saveOwnerJob({
      ...prev,
      id: jobId,
      title: task ? task.title : requestTitle(details, itemName || room),
      item: itemName,
      icon: taskHome?.icon ?? picked?.icon ?? (itemName ? jobIconKind(itemName) : undefined),
      description: details.trim(),
      room,
      roomItem,
      task: taskId ?? undefined,
      base,
      needBy: planTiming ? needBy : '',
      home: homeKeys,
      urgency,
      quoteWindow,
      stage: stage === 'draft' && prev && prev.stage !== 'draft' ? prev.stage : stage,
      photos: photos.map((ph) => ({ name: ph.name, file: !!ph.url })),
      video: video && { name: video.name, seconds: video.seconds, size: video.size, file: !!video.url },
      sound,
      askPros: choosing && askPros.length ? askPros : undefined,
      // Saved now (Save Draft or Continue): it's listed and linked to its task
      unsaved: undefined,
    });
    setJobId(j.id);
    // Keep the photo and video files too (by their place in the list; the job keeps their names)
    const files: Record<string, string> = {};
    photos.forEach((ph, i) => ph.url && (files[`photo-${i}`] = ph.url));
    if (video?.url) files.video = video.url;
    void saveJobMedia(j.id, files, getOwnerJobs().map((x) => x.id));
    return j;
  };
  const saveDraft = () => {
    setSaved(true);
    if (!fromJobs) return;
    const j = persist('draft');
    // Keep the id in the address, so saving again (or coming back) updates the same draft
    setParams(
      (sp) => {
        sp.set('job', j.id);
        return sp;
      },
      { replace: true },
    );
  };

  const description = (
    <Input
      type="multiline"
      label="What’s happening?"
      hideLabel
      rows={3}
      className={task ? 'hc-c13-autosize' : undefined}
      placeholder="e.g. Warm air from the upstairs vents since yesterday. The unit outside is running."
      value={details}
      onValueChange={(v) => {
        setDetails(v);
        if (detailsError) setDetailsError(undefined);
      }}
      error={detailsError}
    />
  );

  const visitPart = needBy ? `done by ${shortDate(needBy)}` : 'choose a date';
  const homePart = homeTimes.length ? ` · you’re home ${listJoin(homeTimes.map((h) => h.toLowerCase()))}` : '';
  const timingSummary = `Quotes ${QUOTES_BY[quoteWindow]} · ${visitPart}${homePart}`;
  const toggleHome = (h: string) => setHomeTimes((ts) => HOME_TIMES.filter((x) => (x === h ? !ts.includes(x) : ts.includes(x))));
  // Review change: from Plan the Timing card's title is the question "When do you need it by?" (the calendar's own
  // label is kept for screen readers only)
  const timingTitle = planTiming ? 'When do you need it by?' : 'Timing';
  const newJobTiming = (
    <>
      <div className="hc-c13-timing__group">
        {/* Review change: one month at a time on the phone, three on web */}
        <ThreeMonthPicker
          label="When do you need it by?"
          hideLabel
          count={device === 'mobile' ? 1 : 3}
          value={needBy}
          onValueChange={(v) => {
            setNeedBy(v);
            setNeedByError(undefined);
          }}
          helper={needBy ? `Needed by ${formatIsoDate(needBy)}${needBy === taskDueIso ? ', when it’s due on your plan' : ''}` : undefined}
          error={needByError}
        />
      </div>
      <div className="hc-c13-timing__group">
        <p id="hc-c13-home" className="hc-input__label">
          When are you usually home?
        </p>
        <ChipGroup role="group" aria-labelledby="hc-c13-home">
          {HOME_TIMES.map((h) => (
            <Chip
              key={h}
              aria-pressed={homeTimes.includes(h)}
              className="hc-c13-chip" selected={homeTimes.includes(h)}
              onClick={() => toggleHome(h)}
            >
              {h}
            </Chip>
          ))}
        </ChipGroup>
        <p className="hc-small hc-muted">Your agent offers visit times that fit.</p>
      </div>
      <p className="hc-c13-timing__summary hc-small" aria-live="polite">
        <Icon name="clock" size={16} />
        <span>{timingSummary}</span>
      </p>
    </>
  );
  // Review change: the AI credits line sits by Continue with the agent (it was in the Timing card)
  const creditsLine = planTiming && <p className="hc-small hc-muted hc-c13-credits-line">Uses 10 of your 180 AI credits, only if a quote arrives.</p>;

  // Review change: the New request page (Request quotes, under Plan) has the Urgency and Quote window dropdowns too, as
  // New job from My jobs (they were rows whose Edit cycled through the choices)
  const rows = planTiming ? (
    newJobTiming
  ) : (
    <>
      {/* Review change: Urgency is a dropdown (Today, This week, Within 2 weeks) instead of a row whose Edit cycled through them */}
      <Select
        label="Urgency" required
        placeholder=""
        options={[1, 0, 2].map((i) => ({ value: String(i), label: URGENCY[i] }))}
        value={String(urgency)}
        onValueChange={(v) => setUrgency(Number(v))}
      />
      {/* Review change: Quote window is a dropdown too (12 hours, 24 hours (default), 48 hours) */}
      <Select
        label="Quote window" required
        placeholder=""
        options={[
          { value: '1', label: '12 hours' },
          { value: '0', label: '24 hours (default)' },
          { value: '2', label: '48 hours' },
        ]}
        value={String(quoteWindow)}
        onValueChange={(v) => setQuoteWindow(Number(v))}
      />
      <CreditsMeter className="hc-c13-credits" size="compact" balance="180 · this search uses 10 credits, only if a quote arrives" />
    </>
  );

  const optionCards = (list: typeof items) => (
    <div role="radiogroup" aria-label="Which item?" className="hc-c13-options">
      {list.map((i) => (
        <OptionCard
          key={i.id}
          role="radio"
          aria-checked={shownItem === i.id}
          icon="home"
          title={i.title}
          description={i.description}
          selected={shownItem === i.id}
          onClick={() => setItem(i.id)}
        />
      ))}
    </div>
  );

  if (device === 'mobile') {
    return (
      <MobileShell
        header={fromJobs ? { title: 'Request Quotes', onBack: toJobs } : { title: 'New request' }}
        bottom={
          <BottomActions
            primaryLabel="Continue with the agent"
            onPrimary={continueWithAgent}
            primaryDisabled={locked3}
            secondaryLabel={saved ? 'Draft saved' : 'Save draft'}
            onSecondary={saveDraft}
          />
        }
      >
        {fromJobs ? (
          <>
            <div className={stepClass(false)}>
              {!task && <StepHead n={1} title="What needs help?" done={step1Done} locked={false} hint="" />}
              {roomPicker}
            </div>
            <div className={stepClass(locked2)} inert={locked2}>
              <StepHead n={stepN(2)} of={stepOf} title="What’s happening?" done={step2Done} locked={locked2} hint={HINT2} />
              {description}
              <div className="hc-c13-media hc-c13-media--fill hc-c13-media--three">{mediaButtons}</div>
              {mediaList}
            </div>
            <div className={stepClass(locked3)} inert={locked3}>
              <StepHead n={stepN(3)} of={stepOf} title={timingTitle} done={step3Done} locked={locked3} hint={HINT3} />
              {rows}
            </div>
            <div className={stepClass(locked2)} inert={locked2}>{whoToAsk}</div>
            {creditsLine}
          </>
        ) : (
          <>
            <h2 className="hc-large-bold">What needs help?</h2>
            {/* Review change: the new homeowner sees "You haven’t added any items yet." and Not sure (was the demo's AC) */}
            {noItemsLine}
            {optionCards(pickItems.filter((i) => i.id === shownItem))}
            {description}
            <div className="hc-c13-media hc-c13-media--fill">
              <Button variant="secondary">Add photo</Button>
              <Button variant="secondary">Record sound</Button>
            </div>
            {rows}
          </>
        )}
        {mediaDialog}
        {preloader}
      </MobileShell>
    );
  }

  return (
    <WebShell nav={task ? origin.nav : fromProp ? 'house' : fromPlan ? 'plan' : fromJobs ? 'quotes' : 'plan'}>
      <div className="hc-web">
        {fromJobs ? (
          <div className="hc-c13-web__title">
            {task ? (
              <ConsoleBreadcrumb
                parent={origin.parent}
                parentTo={origin.parentTo}
                trail={[...origin.trail, { label: task.title, onClick: toTask }]}
                current="Request Quotes"
              />
            ) : fromProp ? (
              <ConsoleBreadcrumb {...propertyCrumb(propName)} current="Request Quotes" />
            ) : (
              <ConsoleBreadcrumb parent={fromPlan ? 'Tasks' : 'Quotes'} parentTo={fromPlan ? screenPath('C11') : `${screenPath('C40')}?view=quotes`} current="Request Quotes" />
            )}
            <h1 className="hc-h2">Request Quotes</h1>
            <p className="hc-medium hc-muted">Tell your agent what needs help. It drafts a brief for you to check before anything goes to pros.</p>
          </div>
        ) : (
          <h1 className="hc-h2">New request</h1>
        )}
        <div className="hc-web__cols">
          <div className="hc-c13-web__main">
            <Card className={`${stepClass(false)}`} padding="large" gap={3}>
              {task ? null : fromJobs ? <StepHead n={1} title="Which item?" done={step1Done} locked={false} hint="" /> : <h2 className="hc-large-bold">Which item?</h2>}
              {/* Review change: the new homeowner sees "You haven’t added any items yet." and only Not sure (was the demo's
                  AC and water heater, with their models and ages) */}
              {!fromJobs && noItemsLine}
              {fromJobs ? roomPicker : optionCards(pickItems)}
            </Card>
            <Card className={`${stepClass(locked2)}`} inert={locked2} padding="large" gap={3}>
              {fromJobs ? (
                <StepHead n={stepN(2)} of={stepOf} title="What’s happening?" done={step2Done} locked={locked2} hint={HINT2} />
              ) : (
                <h2 className="hc-large-bold">What’s happening?</h2>
              )}
              {description}
              <div className="hc-c13-media">
                {fromJobs ? (
                  mediaButtons
                ) : (
                  <>
                    <Button variant="secondary">Add photo</Button>
                    <Button variant="secondary">Add video</Button>
                    <Button variant="secondary">Record sound</Button>
                  </>
                )}
              </div>
              {fromJobs && mediaList}
            </Card>
            {fromJobs && (
              <Card className={stepClass(locked2)} inert={locked2} padding="large" gap={3}>
                {whoToAsk}
              </Card>
            )}
          </div>
          <aside className="hc-c13-web__side">
            {fromJobs ? (
              <Card className={`${planTiming ? 'hc-c13-timing' : 'hc-c13-card--rows'} ${stepClass(locked3)}`} inert={locked3} padding="large" gap={3}>
                <StepHead n={stepN(3)} of={stepOf} title={timingTitle} done={step3Done} locked={locked3} hint={HINT3} />
                {rows}
              </Card>
            ) : (
              <Card className="hc-c13-card--rows" padding="large" gap={3}>{rows}</Card>
            )}
            <Banner title="What happens next">
              Your agent asks up to 3 questions, then drafts a brief for you to check. Nothing goes to pros until you tap Find
              pros.
            </Banner>
            {!fromJobs && (
              <Button fullWidth onClick={continueWithAgent} disabled={locked3}>
                Continue with the agent
              </Button>
            )}
          </aside>
        </div>
        {/* Review change: on the New job page Cancel and Continue with the agent sit at the bottom of the page, at the
            right, at their own widths, Continue last (were full-width buttons at the bottom of the right column) */}
        {fromJobs && (
          <div className="hc-c13-web__actions">
            {creditsLine}
            {/* Review change: Save draft on web too; the draft is listed on My jobs */}
            <Button variant="tertiary" onClick={saveDraft}>
              {saved ? 'Draft saved' : 'Save draft'}
            </Button>
            <Button variant="secondary" onClick={toJobs}>
              Cancel
            </Button>
            <Button onClick={continueWithAgent} disabled={locked3}>
              Continue with the agent
            </Button>
          </div>
        )}
      </div>
      {mediaDialog}
      {preloader}
    </WebShell>
  );
}

function TenantReport() {
  const company = useCompanyName();
  const { device } = usePrototype();
  // Review change: a report started from the tenant's agent chat (Send / Add photos) starts with what they wrote
  const [params] = useSearchParams();
  const described = params.get('describe');
  // Review change: opened from Jobs (New request, ?from=jobs) it sits under Jobs in the breadcrumb and the nav
  const fromJobs = params.get('from') === 'jobs';
  // Review change: opened from the agent chat's Send card (?from=agent) it sits under Agent instead
  const fromAgent = params.get('from') === 'agent';
  const crumbParent = fromJobs ? { label: 'Projects', code: 'C40', nav: 'jobs' as const } : fromAgent ? { label: 'Agent', code: 'C09', nav: 'agent' as const } : { label: 'Dashboard', code: 'C84', nav: 'home' as const };
  // Review change: the form starts blank for everyone (What's wrong?, Room or item and the photos empty); the sample
  // report (its answers and its 3 photos and a video) is the helper menu's Tenant Demo fill-in
  const [issue, setIssue] = useState(described ?? '');
  // From the chat the room isn't known yet, and no photos are attached (Figma 5. Tenant, T7)
  const [room, setRoom] = useState('');
  const [files, setFiles] = useState<File[] | null>(null);
  const [sampleFiles, setSampleFiles] = useState(false);
  useDemoActions([
    {
      label: 'Tenant Demo',
      onClick: () => {
        setIssue('Water under the kitchen sink; cabinet floor is wet');
        setRoom('Kitchen · sink');
        setFiles(null);
        setSampleFiles(true);
      },
    },
  ]);
  const [category, setCategory] = useState('Plumbing');
  // Review change: Back returns to where the report started (Home, Jobs, the agent chat)
  const back = useTenantBack();
  const navigate = useNavigate();
  const { persona } = useTenantInvite();
  // Review change: Send saves the request (it goes into Jobs as "With your landlord") and opens its status page, in place
  // of the form, so Back from there doesn't return to a form already sent (tenantRequests.ts, C18 ?request=)
  const send = () => {
    const from = fromJobs ? 'jobs' : fromAgent ? 'agent' : 'home';
    const attachments = files ? `${plural(files.length, 'file')}` : sampleFiles ? '3 photos · 1 video' : 'None';
    const r = addTenantRequest({ tenantId: persona.tenantId, title: requestTitle(issue, room), description: issue.trim(), room: room.trim(), category, attachments, from });
    navigate(`${screenPath('C18')}?request=${r.id}&from=${from}`, { replace: true });
  };

  const issueField = (
    <Input
      type="multiline"
      label="What’s wrong?" required
      rows={3}
      // Review change: the sample answer is the placeholder, shown while the field is empty
      placeholder="e.g. Water under the kitchen sink; cabinet floor is wet"
      value={issue}
      onValueChange={setIssue}
    />
  );

  const categories = (label: string) => (
    <div className="hc-c13-category">
      <p className="hc-medium-semibold" id="hc-c13-category-label">
        {label}
      </p>
      <ChipGroup role="radiogroup" aria-labelledby="hc-c13-category-label">
        {CATEGORIES.map((c) => (
          <Chip
            key={c}
            role="radio"
            aria-checked={category === c}
            className="hc-c13-chip" selected={category === c}
            onClick={() => setCategory(c)}
          >
            {c}
          </Chip>
        ))}
      </ChipGroup>
    </div>
  );

  // Review change (Figma 5. Tenant): an empty drop zone for photos or a video; the Tenant Demo fill-in adds the sample
  // report's attachments
  const upload =
    files || sampleFiles ? (
      <Upload
        state="done"
        fileName={files ? files[0].name : 'sink-leak.jpg'}
        meta={files ? `${plural(files.length, 'file')}` : '3 photos · 1 video'}
        onReplace={() => {
          setFiles(null);
          setSampleFiles(false);
        }}
      />
    ) : (
      <Upload accept="image/*,video/*" multiple hint="Up to 10 photos and 1 video" onFiles={setFiles} />
    );

  if (device === 'mobile') {
    return (
      <MobileShell
        role="tenant"
        header={{ title: 'Report an issue', onBack: back }}
        bottom={<BottomActions primaryLabel="Send to landlord" onPrimary={send} />}
      >
        {issueField}
        {categories('Category')}
        {upload}
        <p className="hc-small hc-muted">Your landlord gets this with the agent’s triage. You won’t see quotes or prices.</p>
      </MobileShell>
    );
  }

  return (
    <WebShell role="tenant" nav={crumbParent.nav}>
      {/* Review change (Figma 5. Tenant, T7): one card: what's wrong, room, category, photos, where it goes, Send */}
      <div className="hc-web">
        {/* Review change: breadcrumb back to the tenant Home, where this page is opened from */}
        <ConsoleBreadcrumb
          parent={crumbParent.label}
          parentTo={screenPath(crumbParent.code)}
          current="Report an issue"
        />
        <h1 className="hc-h2">Report an issue</h1>
        <Card className="hc-c13-tenant-form" padding="large" gap={3}>
          {issueField}
          <Input label="Room or item" placeholder="e.g. Kitchen · faucet" value={room} onValueChange={setRoom} />
          {categories('Category (allowed by your landlord)')}
          {upload}
          <Banner title="Goes to your landlord">
            The agent triages it and sends it to {company}. You won’t see quotes or prices.
          </Banner>
          <div className="hc-c13-tenant-form__actions">
            <Button onClick={send}>Send to {company}</Button>
          </div>
        </Card>
      </div>
    </WebShell>
  );
}
