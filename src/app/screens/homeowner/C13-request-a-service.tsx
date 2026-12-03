import { useEffect, useState } from 'react';
import { Icon } from '../../../components/Icon/Icon';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { screenPath } from '../../prototype/journeys';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { CreditsMeter } from '../../../components/CreditsMeter/CreditsMeter';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Input } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { Select } from '../../../components/Select/Select';
import { Upload } from '../../../components/Upload/Upload';
import { homeItems, itemPlaces, itemRooms, systems, type HomeItem } from '../../data/sample';
import { TaskIcon } from './_task-icon';
import { MediaAttachments, PhotoDialog, SoundDialog, VideoDialog, type MediaKind, type MediaPhoto, type MediaSound, type MediaVideo } from './_media-dialogs';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { addTenantRequest, requestTitle } from '../../prototype/tenantRequests';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { useTenantBack } from './_tenant-back';
import './C13-request-a-service.css';
import { useCompanyName } from '../../prototype/portfolio';

const TENANT_VARIANT = 'Report an issue (tenant mode)';

const URGENCY = ['This week (your preference)', 'Today', 'Within 2 weeks'];
const WINDOWS = ['Default: 24 hours', '12 hours', '48 hours'];
const CATEGORIES = ['Plumbing', 'HVAC', 'Electrical', 'Appliances', 'Pests', 'Locks'];

const items = [
  ...systems
    .filter((s) => s.id !== 'pool-pump')
    .map((s) => ({ id: s.id, title: s.name, description: `${s.model} · ${s.age}` })),
  { id: 'not-sure', title: 'Not sure', description: 'Describe it and your agent will work it out' },
];

/**
 * Review change: on the New job page (?from=jobs) "Which item?" is two dropdowns: the room first (the places on Systems and
 * appliances that have items, A to Z, then Not sure), then the items in that room (then Something else). The item list is
 * greyed out until a room is picked and clears when the room changes. The picked item shows under them (icon, name, model,
 * age, where).
 */
const ROOM_NOT_SURE = 'not-sure';
const ITEM_OTHER = 'other';
const pickRooms = itemPlaces
  .filter((p) => homeItems.some((i) => itemRooms(i).includes(p)))
  .sort((a, b) => a.localeCompare(b));
const roomItems = (room: string) =>
  homeItems.filter((i) => itemRooms(i).includes(room)).sort((a, b) => a.name.localeCompare(b.name));

function PickedItem({ item }: { item: HomeItem }) {
  return (
    <div className="hc-c13-picked">
      <span className="hc-c13-picked__icon" aria-hidden>
        <TaskIcon kind={item.icon} />
      </span>
      <span className="hc-c13-picked__text">
        <span className="hc-medium-semibold">{item.name}</span>
        <span className="hc-small hc-muted">
          {item.model} · {2025 - item.installed} years · {item.where}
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

function StepHead({ n, title, done, locked, hint }: { n: number; title: string; done: boolean; locked: boolean; hint: string }) {
  return (
    <div className="hc-c13-step__head">
      <span className={`hc-c13-step__num${done ? ' hc-c13-step__num--done' : ''}`} aria-hidden>
        {done ? '✓' : n}
      </span>
      <div className="hc-c13-step__title">
        <h2 className="hc-large-bold">
          <span className="hc-c13-sr">{`Step ${n} of 3: `}</span>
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
  const [params] = useSearchParams();
  // Review change: New Job on My jobs opens this page (?from=jobs) instead of a dialog over My jobs: titled New job,
  // under My jobs (breadcrumb, menu), "What's happening?" starts empty and must be filled in, Continue with the agent
  // starts the request (C48 Outreach progress) and Cancel goes back to My jobs. In the Request quotes journey it's
  // unchanged (New request, the sample description, Continue = next step).
  const fromJobs = params.get('from') === 'jobs';
  const [item, setItem] = useState('ac');
  const [details, setDetails] = useState(fromJobs ? '' : 'Warm air from the upstairs vents since yesterday. The unit outside is running.');
  const [detailsError, setDetailsError] = useState<string | undefined>();
  const [room, setRoom] = useState('');
  const [roomItem, setRoomItem] = useState('');
  const [roomError, setRoomError] = useState<string | undefined>();
  const [itemError, setItemError] = useState<string | undefined>();
  // Review change: on the New job page Add photo / Add video / Record sound open dialogs (_media-dialogs.tsx); what was
  // added is listed under the buttons with Remove. Optional. Mobile gets Add video too. The journey step's buttons stay as they were.
  const [photos, setPhotos] = useState<MediaPhoto[]>([]);
  const [video, setVideo] = useState<MediaVideo>();
  const [sound, setSound] = useState<MediaSound>();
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
  const toJobs = () => flow.go('C40');
  const continueWithAgent = () => {
    if (!fromJobs) return flow.goNext();
    const noRoom = !room;
    const noItem = !!room && room !== ROOM_NOT_SURE && !roomItem;
    const noDetails = !details.trim();
    setRoomError(noRoom ? 'Choose a room.' : undefined);
    setItemError(noItem ? 'Choose an item.' : undefined);
    setDetailsError(noDetails ? 'Describe what’s happening.' : undefined);
    if (noRoom || noItem || noDetails) return;
    setPreloading(true);
  };
  const [preloading, setPreloading] = useState(false);
  const inRoom = room && room !== ROOM_NOT_SURE ? roomItems(room) : [];
  const step1Done = room === ROOM_NOT_SURE || (!!room && !!roomItem);
  const step2Done = step1Done && !!details.trim();
  const locked2 = fromJobs && !step1Done;
  const locked3 = fromJobs && !step2Done;
  const stepClass = (locked: boolean) => `hc-c13-step${locked ? ' hc-c13-step--locked' : ''}`;
  const HINT2 = 'Pick the room and item first.';
  const HINT3 = 'Describe what’s happening first.';
  const picked = inRoom.find((i) => i.id === roomItem);
  const preloader = preloading && <AgentPreloader itemName={picked?.name} onDone={() => flow.go('C48', '?from=jobs')} />;
  const roomPicker = (
    <div className="hc-c13-pick">
      <Select
        label="Room"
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
          label="Item"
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
  const [urgency, setUrgency] = useState(0);
  const [quoteWindow, setQuoteWindow] = useState(0);
  const [saved, setSaved] = useState(false);

  const description = (
    <Input
      type="multiline"
      label="What’s happening?"
      hideLabel
      rows={3}
      placeholder={fromJobs ? 'e.g. Warm air from the upstairs vents since yesterday. The unit outside is running.' : undefined}
      value={details}
      onValueChange={(v) => {
        setDetails(v);
        if (detailsError) setDetailsError(undefined);
      }}
      error={detailsError}
    />
  );

  const rows = (
    <>
      {/* Review change: on the New job page Urgency is a dropdown (Today, This week, Within 2 weeks) instead of a row whose
          Edit cycled through them */}
      {fromJobs ? (
        <Select
          label="Urgency"
          placeholder=""
          options={[1, 0, 2].map((i) => ({ value: String(i), label: URGENCY[i] }))}
          value={String(urgency)}
          onValueChange={(v) => setUrgency(Number(v))}
        />
      ) : (
        <DetailRow
          label="Urgency"
          value={URGENCY[urgency]}
          actionLabel="Edit"
          onAction={() => setUrgency((i) => (i + 1) % URGENCY.length)}
        />
      )}
      {/* Review change: on the New job page Quote window is a dropdown too (12 hours, 24 hours (default), 48 hours) */}
      {fromJobs ? (
        <Select
          label="Quote window"
          placeholder=""
          options={[
            { value: '1', label: '12 hours' },
            { value: '0', label: '24 hours (default)' },
            { value: '2', label: '48 hours' },
          ]}
          value={String(quoteWindow)}
          onValueChange={(v) => setQuoteWindow(Number(v))}
        />
      ) : (
        <DetailRow
          label="Quote window"
          value={WINDOWS[quoteWindow]}
          actionLabel="Edit"
          onAction={() => setQuoteWindow((i) => (i + 1) % WINDOWS.length)}
        />
      )}
      <CreditsMeter className="hc-c13-credits" size="compact" balance="180 · this search uses 10 credits, only if a quote arrives" />
    </>
  );

  const optionCards = (list: typeof items) => (
    <div role="radiogroup" aria-label="Which item?" className="hc-c13-options">
      {list.map((i) => (
        <OptionCard
          key={i.id}
          role="radio"
          aria-checked={item === i.id}
          icon="home"
          title={i.title}
          description={i.description}
          selected={item === i.id}
          onClick={() => setItem(i.id)}
        />
      ))}
    </div>
  );

  if (device === 'mobile') {
    return (
      <MobileShell
        header={fromJobs ? { title: 'New job', onBack: toJobs } : { title: 'New request' }}
        bottom={
          <BottomActions
            primaryLabel="Continue with the agent"
            onPrimary={continueWithAgent}
            primaryDisabled={locked3}
            secondaryLabel={saved ? 'Draft saved' : 'Save draft'}
            onSecondary={() => setSaved(true)}
          />
        }
      >
        {fromJobs ? (
          <>
            <div className={stepClass(false)}>
              <StepHead n={1} title="What needs help?" done={step1Done} locked={false} hint="" />
              {roomPicker}
            </div>
            <div className={stepClass(locked2)} inert={locked2}>
              <StepHead n={2} title="What’s happening?" done={step2Done} locked={locked2} hint={HINT2} />
              {description}
              <div className="hc-c13-media hc-c13-media--fill hc-c13-media--three">{mediaButtons}</div>
              {mediaList}
            </div>
            <div className={stepClass(locked3)} inert={locked3}>
              <StepHead n={3} title="Timing" done={false} locked={locked3} hint={HINT3} />
              {rows}
            </div>
          </>
        ) : (
          <>
            <h2 className="hc-large-bold">What needs help?</h2>
            {optionCards(items.filter((i) => i.id === item))}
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
    <WebShell nav={fromJobs ? 'jobs' : 'plan'}>
      <div className="hc-c13-web">
        {fromJobs ? (
          <div className="hc-c13-web__title">
            <ConsoleBreadcrumb parent="My jobs" parentTo={screenPath('C40')} current="New job" />
            <h1 className="hc-h2">New job</h1>
            <p className="hc-medium hc-muted">Tell your agent what needs help. It drafts a brief for you to check before anything goes to pros.</p>
          </div>
        ) : (
          <h1 className="hc-h2">New request</h1>
        )}
        <div className="hc-c13-web__cols">
          <div className="hc-c13-web__main">
            <section className={`hc-c13-card ${stepClass(false)}`}>
              {fromJobs ? <StepHead n={1} title="Which item?" done={step1Done} locked={false} hint="" /> : <h2 className="hc-large-bold">Which item?</h2>}
              {fromJobs ? roomPicker : optionCards(items)}
            </section>
            <section className={`hc-c13-card ${stepClass(locked2)}`} inert={locked2}>
              {fromJobs ? (
                <StepHead n={2} title="What’s happening?" done={step2Done} locked={locked2} hint={HINT2} />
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
            </section>
          </div>
          <aside className="hc-c13-web__side">
            {fromJobs ? (
              <section className={`hc-c13-card hc-c13-card--rows ${stepClass(locked3)}`} inert={locked3}>
                <StepHead n={3} title="Timing" done={false} locked={locked3} hint={HINT3} />
                {rows}
              </section>
            ) : (
              <section className="hc-c13-card hc-c13-card--rows">{rows}</section>
            )}
            <Banner title="What happens next">
              Your agent asks up to 3 questions, then drafts a brief for you to check. Nothing goes to pros until you tap Find
              pros.
            </Banner>
            <Button fullWidth onClick={continueWithAgent} disabled={locked3}>
              Continue with the agent
            </Button>
            {fromJobs && (
              <Button fullWidth variant="secondary" onClick={toJobs}>
                Cancel
              </Button>
            )}
          </aside>
        </div>
      </div>
      {mediaDialog}
      {preloader}
    </WebShell>
  );
}

function TenantReport() {
  const company = useCompanyName();
  const { device } = usePrototype();
  const flow = useFlow();
  // Review change: a report started from the tenant's agent chat (Send / Add photos) starts with what they wrote
  const [params] = useSearchParams();
  const described = params.get('describe');
  // Review change: opened from Jobs (New request, ?from=jobs) it sits under Jobs in the breadcrumb and the nav
  const fromJobs = params.get('from') === 'jobs';
  // Review change: opened from the agent chat's Send card (?from=agent) it sits under Agent instead
  const fromAgent = params.get('from') === 'agent';
  const crumbParent = fromJobs ? { label: 'Jobs', code: 'C40', nav: 'jobs' as const } : fromAgent ? { label: 'Agent', code: 'C09', nav: 'agent' as const } : { label: 'Home', code: 'C84', nav: 'home' as const };
  const [issue, setIssue] = useState(described ?? 'Water under the kitchen sink; cabinet floor is wet');
  // From the chat the room isn't known yet, and no photos are attached (Figma 5. Tenant, T7)
  const [room, setRoom] = useState(described ? '' : 'Kitchen · sink');
  const [files, setFiles] = useState<File[] | null>(null);
  const [category, setCategory] = useState('Plumbing');
  // Review change: Back returns to where the report started (Home, Jobs, the agent chat)
  const back = useTenantBack();
  const navigate = useNavigate();
  const { persona } = useTenantInvite();
  // Review change: Send saves the request (it goes into Jobs as "With your landlord") and opens its status page, in place
  // of the form, so Back from there doesn't return to a form already sent (tenantRequests.ts, C18 ?request=)
  const send = () => {
    const from = fromJobs ? 'jobs' : fromAgent ? 'agent' : 'home';
    const attachments = files ? `${files.length} ${files.length === 1 ? 'file' : 'files'}` : described ? 'None' : '3 photos · 1 video';
    const r = addTenantRequest({ tenantId: persona.tenantId, title: requestTitle(issue, room), description: issue.trim(), room: room.trim(), category, attachments, from });
    navigate(`${screenPath('C18')}?request=${r.id}&from=${from}`, { replace: true });
  };

  const issueField = <Input type="multiline" label="What’s wrong?" rows={3} value={issue} onValueChange={setIssue} />;

  const categories = (label: string) => (
    <div className="hc-c13-category">
      <p className="hc-medium-semibold" id="hc-c13-category-label">
        {label}
      </p>
      <div className="hc-c13-chips" role="radiogroup" aria-labelledby="hc-c13-category-label">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={category === c}
            className={['hc-c13-chip', category === c && 'hc-c13-chip--selected'].filter(Boolean).join(' ')}
            onClick={() => setCategory(c)}
          >
            {c}
          </button>
        ))}
      </div>
    </div>
  );

  // Review change (Figma 5. Tenant): an empty drop zone for photos or a video; the sample report keeps its attachments
  const upload =
    files || !described ? (
      <Upload
        state="done"
        fileName={files ? files[0].name : 'sink-leak.jpg'}
        meta={files ? `${files.length} ${files.length === 1 ? 'file' : 'files'}` : '3 photos · 1 video'}
        onReplace={() => setFiles(null)}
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
      <div className="hc-c13-web">
        {/* Review change: breadcrumb back to the tenant Home, where this page is opened from */}
        <ConsoleBreadcrumb
          parent={crumbParent.label}
          parentTo={screenPath(crumbParent.code)}
          current="Report an issue"
        />
        <h1 className="hc-h2">Report an issue</h1>
        <section className="hc-c13-card hc-c13-tenant-form">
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
        </section>
      </div>
    </WebShell>
  );
}
