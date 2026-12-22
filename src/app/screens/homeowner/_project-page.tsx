import { Fragment, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Card } from '../../../components/Card/Card';
import { ChangeOrderCard } from '../../../components/ChangeOrderCard/ChangeOrderCard';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { openConvoDock } from '../../messages/dockStore';
import { ConversationsList } from '../../messages/ConversationsList';
import { choosePro, convosForProject, ensureQuoteConvo, PARTIES, registerParty, useMessagesChanged } from '../../messages/store';
import { useFlow } from '../../prototype/flow';
import { propertyAddressNow } from '../../prototype/homeNickname';
import { screenPath } from '../../prototype/journeys';
import { useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { ExplainedTitle } from '../../shells/Explainer';
import { FormDialog } from '../../shells/EditDialog';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { homeTab, propertiesPath } from './_home-links';
import { PageTabs, type PageTab } from './_page-tabs';
import { EditProjectDialog } from './_project-dialog';
import { useProjectEdits } from './_project-edits';
import { PHASES, phaseLabel, projectMoney as money, setProjectState, type Project, type ProjectQuote, type ScopeItem } from './_project-data';
import { NotesPopup, RecordNotes } from './_record-notes';
import { AttachmentsEditor, readExtras } from './_task-attachments';
import { PriorityMark } from './_task-fields';
import { dayLabel, useTasks } from './_tasks';
import './C79-portfolio-dashboard.css';
import './_project-page.css';

/*
 * Review change (project page): one page for a project from request to paid (C18 ?job=<id>). The top says where it is
 * and what's next (a stepper, Requested → Quotes → Booked → Work → Verify → Paid, and a Next Step card with the one thing
 * to do). The tabs hold everything else: Overview (what it's about, your pro, the work and the money at a glance, notes,
 * actions), Quotes (side by side, the Agent's pick and why, things to check, choose and book), Work (the pro marks each item
 * done with a photo, you verify it or flag it, then sign off), Payments (where your money is, the invoice), Documents
 * (photos before, during and after; quotes, invoice, receipt, warranty), Conversations and History. Opened from a
 * property (from=property) it stays in that property: its menu and Properties / <address> / Projects.
 */

type Crumb = { label: string; to: string };
type Origin = { parent: string; parentTo: string; trail: Crumb[]; nav: 'house' | 'jobs' | 'home' | 'plan' };

/** Where the page was opened from, for the breadcrumb and the menu */
export function projectOrigin(params: URLSearchParams, taskTitle?: string): Origin {
  const quotes = params.get('via') === 'quotes';
  // A project made from a task, opened from Tasks or the task: Tasks / <task> / PR-####
  if (params.get('from') === 'plan') {
    const task = params.get('task');
    return { parent: 'Tasks', parentTo: screenPath('C11'), nav: 'plan', trail: task && taskTitle ? [{ label: taskTitle, to: `${screenPath('C12')}?task=${task}` }] : [] };
  }
  if (params.get('from') === 'property')
    return {
      parent: 'Properties',
      parentTo: propertiesPath(),
      nav: 'house',
      trail: [
        { label: propertyAddressNow(), to: homeTab('property') },
        quotes ? { label: 'Quotes', to: homeTab('jobs', '&view=quotes') } : { label: 'Projects', to: homeTab('jobs') },
      ],
    };
  if (params.get('from') === 'home') return { parent: 'Dashboard', parentTo: screenPath('C08'), nav: 'home', trail: [] };
  return quotes
    ? { parent: 'Projects', parentTo: screenPath('C40'), nav: 'jobs', trail: [{ label: 'Quotes', to: `${screenPath('C40')}?view=quotes` }] }
    : { parent: 'Projects', parentTo: screenPath('C40'), nav: 'jobs', trail: [] };
}

/** A project's page address, opened from a list (from: where the list is; quotes: open its Quotes tab) */
export const projectPath = (id: string, from: 'property' | 'jobs' | 'home', quotes = false) =>
  `${screenPath('C18', 'homeowner')}?job=${encodeURIComponent(id)}&from=${from}${quotes ? '&via=quotes&tab=quotes' : ''}`;

/* ---------------- Small helpers ---------------- */

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^[A-Z0-9]/.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join('');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Thu, Nov 20" → a number to sort by (soonest first); "Today" and "Tomorrow" first */
const whenRank = (s?: string) => {
  if (!s) return Infinity;
  if (/today/i.test(s)) return 0;
  if (/tomorrow/i.test(s)) return 1;
  const m = s.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\w* (\d{1,2})/);
  return m ? MONTHS.indexOf(m[1]) * 40 + Number(m[2]) + (MONTHS.indexOf(m[1]) < 10 ? 500 : 0) : 900;
};

/** The pro's id in Messages (registered the first time you message a pro not in the sample) */
function partyFor(name: string, trade: string): string {
  const found = Object.entries(PARTIES).find(([, p]) => p.role === 'pro' && (p.name === name || p.name.startsWith(name) || name.startsWith(p.name)));
  if (found) return found[0];
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
  registerParty(id, { name, role: 'pro', sub: `${trade} · Phoenix` });
  return id;
}
function messagePro(p: Project, pro: string, trade: string, question?: string) {
  const id = partyFor(pro, trade);
  const { chatId, convoId } = ensureQuoteConvo(id, p.quoteId ?? p.ref, p.title, [
    { from: id, text: question ? `Happy to answer any questions about the ${p.title.toLowerCase()}.` : `Hi! This is about the ${p.title.toLowerCase()} (${p.ref}).` },
  ]);
  openConvoDock(chatId, convoId);
}

/** What to look out for on a quote; positive ones are reassuring, the rest are worth a question */
type Check = { text: string; tone: 'good' | 'warn' | 'bad' };
function checksFor(q: ProjectQuote, median: number): Check[] {
  const out: Check[] = [];
  // What HouseCue checked is its own row; these are what that means for you
  if (!q.trust.complaints) out.push({ text: 'Ask about the open complaint before you choose', tone: 'bad' });
  if (!q.inNetwork) out.push({ text: 'You’d pay them directly, without HouseCue’s hold or guarantee', tone: 'bad' });
  if (q.trust.background === 'running') out.push({ text: 'You can choose them once the background check clears', tone: 'warn' });
  if (!q.trust.insurance && q.inNetwork) out.push({ text: 'Ask for their insurance certificate', tone: 'warn' });
  if (q.price && median && q.price > median * 1.2) out.push({ text: `${Math.round((q.price / median - 1) * 100)}% above the middle quote`, tone: 'warn' });
  if (q.price && median && q.price < median * 0.8) out.push({ text: 'Much lower than the rest: ask what’s left out', tone: 'warn' });
  if (q.revisedFrom) out.push({ text: `Lowered from ${money(q.revisedFrom)} after your questions`, tone: 'good' });
  if (q.jobsWithYou) out.push({ text: `Has done ${q.jobsWithYou} job${q.jobsWithYou === 1 ? '' : 's'} for you`, tone: 'good' });
  return out;
}
/** The Agent's pick: checked and trusted first, then rating, warranty, price and how soon */
function agentPick(quotes: ProjectQuote[]): { pick: ProjectQuote; why: string[] } | null {
  const ready = quotes.filter((q) => q.price && (q.status === 'in' || q.status === 'chosen'));
  if (!ready.length) return null;
  const prices = ready.map((q) => q.price!);
  const [lo, hi] = [Math.min(...prices), Math.max(...prices)];
  const score = (q: ProjectQuote) =>
    (q.rating ?? 4) * 20 +
    (q.trust.license && q.trust.insurance && q.trust.background === 'clear' && q.trust.complaints ? 25 : -20) +
    (q.inNetwork ? 10 : -25) +
    q.warrantyMonths +
    (hi > lo ? ((hi - q.price!) / (hi - lo)) * 18 : 0) +
    q.jobsWithYou * 4 -
    Math.min(whenRank(q.earliest), 900) / 100;
  const pick = [...ready].sort((a, b) => score(b) - score(a))[0];
  const why: string[] = [];
  if (pick.trust.license && pick.trust.insurance && pick.trust.background === 'clear') why.push('licensed, insured and background-checked');
  if (pick.rating && pick.rating >= Math.max(...ready.map((q) => q.rating ?? 0))) why.push(`the best rated (★ ${pick.rating} from ${pick.reviews} reviews)`);
  if (pick.warrantyMonths >= Math.max(...ready.map((q) => q.warrantyMonths))) why.push(`the longest warranty (${pick.warranty})`);
  if (pick.price === lo) why.push('the lowest price');
  else why.push(`${money(pick.price! - lo)} more than the lowest, for the checks and warranty`);
  if (pick.jobsWithYou) why.push(`they’ve worked for you before`);
  return { pick, why };
}

/* ---------------- The page ---------------- */

type Dialog = null | 'edit' | 'decline' | 'choose' | 'flag' | 'signoff' | 'problem' | 'rate' | 'invite' | 'cancel' | 'reschedule';

export function ProjectPage({ project: raw }: { project: Project }) {
  const { device } = usePrototype();
  const mobile = device === 'mobile';
  const flow = useFlow();
  const [params, setParams] = useSearchParams();
  const taskTitle = useTasks().all.find((t) => t.id === params.get('task'))?.title;
  const origin = projectOrigin(params, taskTitle);
  const fresh = useNewUser() === 'homeowner';
  useMessagesChanged();
  const edit = useProjectEdits()[raw.id];
  const p: Project = edit
    ? { ...raw, title: edit.title || raw.title, description: edit.description ?? raw.description, room: edit.room !== undefined ? edit.room || '—' : raw.room, category: edit.category || raw.category, priority: edit.priority ?? raw.priority, needBy: edit.needBy || raw.needBy }
    : raw;
  const extras = readExtras(edit?.extras);
  const set = (change: Parameters<typeof setProjectState>[1]) => setProjectState(p.id, change);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [choosing, setChoosing] = useState<ProjectQuote | null>(null);
  const [flagging, setFlagging] = useState<ScopeItem | null>(null);
  const [toast, setToast] = useState('');
  const say = (m: string) => setToast(m);
  const goTab = (tab: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', tab);
        return next;
      },
      { replace: true },
    );

  const inQuotes = p.quotes.filter((q) => q.price && q.status !== 'waiting' && q.status !== 'declined');
  const waiting = p.quotes.filter((q) => q.status === 'waiting');
  const chosen = p.quotes.find((q) => q.status === 'chosen');
  const pick = agentPick(p.quotes);
  const doneCount = p.scope.filter((s) => s.proDone).length;
  const verifiedIds = new Set([...(p.mine.verified ?? []), ...p.scope.filter((s) => s.verifiedOn).map((s) => s.id)]);
  const verifiedCount = p.scope.filter((s) => verifiedIds.has(s.id)).length;
  const flags = p.mine.flags ?? {};
  const flagCount = Object.keys(flags).length;
  const allVerified = p.scope.length > 0 && verifiedCount === p.scope.length;
  const total = p.invoice?.total ?? p.price ?? 0;
  const messageMain = () => (p.pro ? messagePro(p, p.pro.name, p.pro.trade) : goTab('quotes'));

  /* ---- What's next: the one thing to do now ---- */
  type Next = { icon: IconName; title: string; body: ReactNode; main?: { label: string; onClick: () => void }; second?: { label: string; onClick: () => void }; tone: 'action' | 'wait' | 'done' | 'problem' };
  const next: Next = (() => {
    if (p.diy) return { icon: 'tasks', tone: p.closed ? 'done' : 'wait', title: p.closed ? 'You did this one yourself' : 'You’re doing this one yourself', body: p.description };
    switch (p.stage) {
      case 'approval':
      case 'waiting-tenant':
        return {
          icon: 'checklist',
          tone: 'action',
          title: 'Approve it so your agent can get quotes',
          body: <>Your agent will ask 3 trusted pros near you. {p.budget ? `${p.budget}.` : ''} Nothing is booked or paid until you choose.</>,
          main: { label: 'Approve and Get Quotes', onClick: () => (set((s) => ({ ...s, approved: true, declined: false })), say('Approved. Your agent is asking 3 pros for quotes.')) },
          second: { label: 'Decline', onClick: () => setDialog('decline') },
        };
      case 'quoting':
        return {
          icon: 'orders',
          tone: inQuotes.length ? 'action' : 'wait',
          title: inQuotes.length ? `${inQuotes.length} of ${inQuotes.length + waiting.length} quotes are in` : 'Your agent is getting quotes',
          body: inQuotes.length ? <>You can compare them now, or wait for the rest{p.quotesDue ? ` (due ${p.quotesDue})` : ''}.</> : <>Quotes usually come in within a day. We’ll tell you when they do.</>,
          main: inQuotes.length ? { label: 'Compare Quotes', onClick: () => goTab('quotes') } : { label: 'Add a Pro You Know', onClick: () => setDialog('invite') },
          second: { label: 'Get More Quotes', onClick: () => (set((s) => ({ ...s, moreQuotes: Math.min(3, (s.moreQuotes ?? 0) + 1) })), say('Asked one more pro to quote.')) },
        };
      case 'quotes-ready':
        return {
          icon: 'orders',
          tone: 'action',
          title: `${inQuotes.length} quotes are ready to compare`,
          body: pick ? <>Your agent recommends <strong>{pick.pick.pro}</strong> at {money(pick.pick.price!)}: {pick.why[0]}.</> : 'Compare them side by side and choose one.',
          main: { label: 'Compare Quotes', onClick: () => goTab('quotes') },
          second: pick ? { label: `Choose ${pick.pick.pro}`, onClick: () => (setChoosing(pick.pick), setDialog('choose')) } : undefined,
        };
      case 'scheduled':
      case 'planned':
      case 'overdue':
        return {
          icon: 'calendar',
          tone: 'wait',
          title: p.visit ? `Visit booked: ${p.visit.when}` : 'Visit booked',
          body: <>{p.pro?.name ?? 'Your pro'} will mark each item done with a photo. {p.money.held ? `${money(p.money.held)} is held on your card, not charged.` : ''}</>,
          main: { label: 'Message the Pro', onClick: messageMain },
          second: { label: 'Reschedule', onClick: () => setDialog('reschedule') },
        };
      case 'needs-access':
        return { icon: 'warning', tone: 'problem', title: 'The pro couldn’t get in', body: 'Pick a new time so they can come back.', main: { label: 'Reschedule', onClick: () => setDialog('reschedule') }, second: { label: 'Message the Pro', onClick: messageMain } };
      case 'in-progress':
        return {
          icon: 'service',
          tone: 'wait',
          title: `${p.pro?.name ?? 'The pro'} is working on it`,
          body: <>{doneCount} of {p.scope.length} items done so far. You’ll check each one when they finish.</>,
          main: { label: 'See the Work', onClick: () => goTab('work') },
          second: p.changeOrders.some((c) => c.status === 'Waiting on you') ? { label: 'Review Change Order', onClick: () => goTab('work') } : { label: 'Message the Pro', onClick: messageMain },
        };
      case 'sign-off':
        return {
          icon: 'checklist',
          tone: 'action',
          title: allVerified ? 'Everything is verified. Sign off to pay.' : `Check the work: ${verifiedCount} of ${p.scope.length} verified`,
          body: allVerified ? <>{money(total)} is paid from the hold on your card: 90% now, 10% in 30 days.</> : <>The pro marked every item done, with photos. Verify each one, or flag what isn’t right. Nothing is paid until you sign off.</>,
          main: allVerified ? { label: `Sign Off and Pay ${money(total)}`, onClick: () => setDialog('signoff') } : { label: 'Check the Work', onClick: () => goTab('work') },
          second: { label: 'Something’s Wrong', onClick: () => setDialog('problem') },
        };
      case 'disputed':
        return {
          icon: 'warning',
          tone: 'problem',
          title: 'Payment frozen while it’s sorted out',
          body: <>{p.mine.problem ? `You reported: “${p.mine.problem}”. ` : ''}{p.pro?.name ?? 'The pro'} has 2 days to come back and fix it. {money(p.money.held)} stays on hold.</>,
          main: { label: 'Message the Pro', onClick: messageMain },
          second: { label: 'See Payments', onClick: () => goTab('payments') },
        };
      case 'done':
        return {
          icon: 'success',
          tone: 'done',
          title: p.mine.rating ? `Done. You rated ${p.pro?.name} ${p.mine.rating} stars.` : 'Done and paid',
          body: <>{p.warranty ? `Covered by ${p.warranty.label}, until ${p.warranty.until}.` : ''} {p.money.holdback ? `${money(p.money.holdback.amount)} goes to the pro on ${p.money.holdback.until}.` : ''}</>,
          main: p.mine.rating || !p.pro ? { label: 'See Payments', onClick: () => goTab('payments') } : { label: `Rate ${p.pro.name}`, onClick: () => setDialog('rate') },
          second: p.pro ? { label: 'Book Again', onClick: () => flow.go('C13', '?from=jobs') } : undefined,
        };
      case 'declined':
        return { icon: 'close', tone: 'done', title: 'Declined', body: p.declineReason ?? 'Nothing was booked or paid.', main: { label: 'Reopen', onClick: () => set((s) => ({ ...s, declined: false, reopened: true, cancelled: false })) } };
    }
  })();

  // The phone's bottom button: the next step, unless it only opens the tab you're on (then Choose the Agent's pick, or none)
  const here = params.get('tab');
  const opensHere = !!next.main && ((here === 'quotes' && next.main.label === 'Compare Quotes') || (here === 'work' && /^(See|Check) the Work$/.test(next.main.label)));
  const bottomMain = opensHere ? (next.second?.label.startsWith('Choose') ? next.second : undefined) : next.main;
  // On the phone the card leaves out what the bottom button already does
  const cardSecond = mobile && next.second === bottomMain ? undefined : next.second;

  /* ---- Header pieces ---- */
  const pill = <StatusPill label={p.status} tone={p.tone} />;
  const pencil = !p.closed && (
    <Button variant="tertiary" size="small" icon="edit" aria-label="Edit project" title="Edit project" className="hc-proj-pencil" onClick={() => setDialog('edit')} />
  );
  const strip = (
    <ul className={mobile ? 'hc-proj-strip hc-proj-strip--mobile' : 'hc-proj-strip'} aria-label="At a glance">
      {[
        ['schedule', 'Stage', p.phase < 0 ? 'Declined' : phaseLabel(p, p.phase), `Step ${Math.max(1, p.phase + 1)} of ${PHASES.length}`],
        ['account', 'Pro', p.pro?.name ?? (p.diy ? 'You' : 'Not chosen yet'), p.pro ? `★ ${p.pro.rating ?? '—'} · ${p.pro.trade}` : inQuotes.length ? `${inQuotes.length} quote${inQuotes.length === 1 ? '' : 's'} in` : undefined],
        ['calendar', 'Visit', p.visit?.when ?? 'Not booked', p.visit?.status],
        ['dollar-sign', p.price ? 'Price' : 'Budget', p.price ? money(total) : (p.budget ?? (inQuotes.length ? `${money(Math.min(...inQuotes.map((q) => q.price!)))}+` : '—')), p.price ? (p.stage === 'done' ? 'Paid' : p.money.held ? 'Held, not charged' : undefined) : inQuotes.length ? 'Lowest quote' : undefined],
        ['clock', p.needBy ? 'Needed By' : 'Reported', p.needBy ? dayLabel(p.needBy, true) : p.reported, p.priority === 'High' ? 'High priority' : undefined],
      ].map(([icon, label, value, sub]) => (
        <li key={label} className="hc-proj-strip__item">
          <span className="hc-proj-strip__icon" aria-hidden>
            <Icon name={icon as IconName} size={20} />
          </span>
          <span className="hc-proj-strip__text">
            <span className="hc-small hc-muted">{label}</span>
            <span className="hc-medium-semibold">{value}</span>
            {sub && <span className="hc-small hc-muted">{sub}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
  const stepper = p.phase >= 0 && !p.diy && (
    <ol className="hc-proj-steps" aria-label="Where this project is">
      {PHASES.map((_, i) => {
        const state = i < p.phase || (i === p.phase && p.stage === 'done') ? 'done' : i === p.phase ? 'current' : 'upcoming';
        const sub = [
          p.reported,
          inQuotes.length ? `${inQuotes.length} of ${p.quotes.length || p.quotesAsked}` : p.phase >= 1 ? 'Asking pros' : '',
          p.visit?.when.split(',')[0] ?? '',
          p.scope.length && p.phase >= 3 ? `${doneCount}/${p.scope.length} done` : '',
          p.phase >= 4 ? `${verifiedCount}/${p.scope.length} verified` : '',
          p.stage === 'done' ? money(total) : '',
        ][i];
        return (
          <li key={i} className={`hc-proj-step hc-proj-step--${state}`} aria-current={state === 'current' ? 'step' : undefined}>
            <span className="hc-proj-step__dot" aria-hidden>
              {state === 'done' ? <Icon name="check" size={16} /> : i + 1}
            </span>
            <span className="hc-proj-step__text">
              <span className={state === 'upcoming' ? 'hc-small' : 'hc-small-bold'}>{phaseLabel(p, i)}</span>
              {sub && !mobile && <span className="hc-small hc-muted">{sub}</span>}
            </span>
            <span className="hc-visually-hidden">{state === 'done' ? ' (done)' : state === 'current' ? ' (now)' : ''}</span>
          </li>
        );
      })}
    </ol>
  );
  const nextCard = (
    <section className={`hc-proj-next hc-proj-next--${next.tone}`} aria-labelledby="hc-proj-next-title">
      <span className="hc-proj-next__icon" aria-hidden>
        <Icon name={next.icon} size={24} />
      </span>
      <div className="hc-proj-next__text">
        <p className="hc-small-bold hc-proj-next__eyebrow">{next.tone === 'action' ? 'Your next step' : next.tone === 'problem' ? 'Needs attention' : next.tone === 'done' ? 'Finished' : 'What’s happening'}</p>
        <h2 id="hc-proj-next-title" className="hc-large-bold">
          {next.title}
        </h2>
        {next.body && <p className="hc-medium">{next.body}</p>}
      </div>
      {((next.main && !mobile) || cardSecond) && (
        <div className="hc-proj-next__actions">
          {next.main && !mobile && <Button onClick={next.main.onClick}>{next.main.label}</Button>}
          {cardSecond && (
            <Button variant="secondary" onClick={cardSecond.onClick}>
              {cardSecond.label}
            </Button>
          )}
        </div>
      )}
    </section>
  );
  const toastEl = toast && (
    <Banner tone="success" title={toast} onClose={() => setToast('')}>
      {null}
    </Banner>
  );

  /* ---- Overview ---- */
  const field = (label: string, value: ReactNode, wide?: boolean) => (
    <div className={wide ? 'hc-proj-field hc-proj-field--wide' : 'hc-proj-field'}>
      <dt className="hc-small hc-muted">{label}</dt>
      <dd className="hc-medium">{value}</dd>
    </div>
  );
  const detailsCard = (
    <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-about">
      <div className="hc-proj-card-head">
        <ExplainedTitle k="project-about">
          <h2 id="hc-proj-about" className="hc-large-bold">
            What It’s About
          </h2>
        </ExplainedTitle>
        <span className="hc-small hc-muted">{p.ref}</span>
      </div>
      <dl className="hc-proj-fields">
        {field('What’s wrong or wanted', p.description, true)}
        {field('Where', p.room)}
        {field('Kind of work', p.category)}
        {field('Priority', <span className="hc-proj-priority"><PriorityMark priority={p.priority} decorative /> {p.priority}</span>)}
        {field('Reported', p.reported)}
        {p.needBy && field('Needed By', dayLabel(p.needBy, true))}
        {field('Property', propertyAddressNow())}
      </dl>
      {p.triage && (
        <div className="hc-proj-agent">
          <Icon name="agent" size={20} />
          <p className="hc-medium">
            <strong>Your agent: </strong>
            {p.triage}
          </p>
        </div>
      )}
      {(p.photos.some((ph) => ph.phase === 'Reported') || extras.attachments.length > 0) && (
        <div className="hc-proj-thumbs" aria-label="Your photos">
          {p.photos
            .filter((ph) => ph.phase === 'Reported')
            .map((ph) => (
              <figure key={ph.id} className="hc-proj-thumb">
                <ImagePlaceholder label={ph.label} height={72} />
              </figure>
            ))}
          {extras.attachments.map((a) => (
            <span key={a.id} className="hc-small hc-proj-file-chip">
              <Icon name="document" size={16} /> {a.name}
            </span>
          ))}
        </div>
      )}
    </Card>
  );

  const trustRow = (t: Project['quotes'][number]['trust'], inNetwork: boolean) => (
    <ul className="hc-proj-trust" aria-label="What HouseCue checked">
      {[
        [t.license, t.license ? `Licensed · ${t.licenseNo}` : 'No licence on file'],
        [t.insurance, t.insurance ? `Insured · ${t.insuranceNote}` : `Insurance: ${t.insuranceNote ?? 'not verified'}`],
        [t.background === 'clear', t.background === 'clear' ? 'Background-checked' : t.background === 'running' ? 'Background check running' : 'Not background-checked'],
        [t.complaints, t.complaints ? 'No open complaints' : 'Open ROC complaint'],
        [inNetwork, inNetwork ? 'On HouseCue: paid through your hold' : 'Not on HouseCue'],
      ].map(([ok, text]) => (
        <li key={String(text)} className={ok ? 'hc-proj-trust__ok' : 'hc-proj-trust__warn'}>
          <Icon name={ok ? 'success' : 'warning'} size={16} />
          <span className="hc-small">{text}</span>
        </li>
      ))}
    </ul>
  );

  const vendorCard = (
    <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-pro">
      <ExplainedTitle k="project-pro">
        <h2 id="hc-proj-pro" className="hc-large-bold">
          {p.pro ? 'Your Pro' : 'Pros'}
        </h2>
      </ExplainedTitle>
      {p.pro ? (
        <>
          <div className="hc-proj-pro">
            <span className="hc-proj-avatar" aria-hidden>
              {initials(p.pro.name)}
            </span>
            <div className="hc-proj-pro__text">
              <p className="hc-medium-semibold">{p.pro.name}</p>
              <p className="hc-small hc-muted">
                {p.pro.trade} · {p.pro.city} · {p.pro.since}
              </p>
              <p className="hc-small">
                <span className="hc-proj-stars">★ {p.pro.rating ?? '—'}</span> ({p.pro.reviews} reviews) · <StatusPill label={p.pro.tier} tone={p.pro.tier === 'Preferred' ? 'success' : p.pro.tier === 'Approved' ? 'info' : 'warning'} />
              </p>
            </div>
          </div>
          {trustRow(p.pro.trust, p.pro.inNetwork)}
          <dl className="hc-proj-fields">
            {field('Phone', <a className="hc-link" href={`tel:${p.pro.phone}`}>{p.pro.phone}</a>)}
            {field('Email', <a className="hc-link" href={`mailto:${p.pro.email}`}>{p.pro.email}</a>)}
            {field('Jobs with you', p.pro.jobsWithYou ? `${p.pro.jobsWithYou} before this one` : 'This is the first')}
            {field('Replies', p.pro.replies)}
            {chosen && field('Quote', `${money(chosen.price ?? 0)} · ${chosen.warranty}`)}
          </dl>
          <div className="hc-proj-row">
            <Button variant="secondary" size="small" leadingIcon="chat" onClick={messageMain}>
              Message
            </Button>
            <Button variant="secondary" size="small" leadingIcon="phone" onClick={() => (window.location.href = `tel:${p.pro!.phone}`)}>
              Call
            </Button>
            {p.quotes.length > 1 && (
              <Button variant="tertiary" size="small" onClick={() => goTab('quotes')}>
                See All Quotes
              </Button>
            )}
          </div>
        </>
      ) : p.diy ? (
        <p className="hc-medium hc-muted">You’re doing this one. If it turns out to be more than you want to take on, get quotes from pros.</p>
      ) : (
        <>
          <p className="hc-medium">
            {inQuotes.length
              ? `${inQuotes.length} pro${inQuotes.length === 1 ? ' has' : 's have'} quoted, from ${money(Math.min(...inQuotes.map((q) => q.price!)))} to ${money(Math.max(...inQuotes.map((q) => q.price!)))}.`
              : p.phase >= 1
                ? 'Your agent is asking pros near you.'
                : 'Approve the project and your agent asks 3 pros near you.'}{' '}
            {waiting.length > 0 && `Waiting on ${waiting.length}.`}
          </p>
          {pick && (
            <div className="hc-proj-agent">
              <Icon name="agent" size={20} />
              <p className="hc-medium">
                <strong>Agent’s pick: {pick.pick.pro}</strong>, {pick.why.slice(0, 2).join(', ')}.
              </p>
            </div>
          )}
          {inQuotes.length > 0 && (
            <div className="hc-proj-row">
              <Button size="small" onClick={() => goTab('quotes')}>
                Compare Quotes
              </Button>
            </div>
          )}
        </>
      )}
    </Card>
  );

  const progress = (n: number, of: number, label: string) => (
    <div className="hc-proj-progress">
      <div className="hc-proj-progress__bar" role="progressbar" aria-valuemin={0} aria-valuemax={of} aria-valuenow={n} aria-label={label}>
        <span style={{ width: `${of ? (n / of) * 100 : 0}%` }} />
      </div>
      <span className="hc-small hc-muted">{label}</span>
    </div>
  );
  const workSummary = p.scope.length > 0 && (
    <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-work-sum">
      <div className="hc-proj-card-head">
        <h2 id="hc-proj-work-sum" className="hc-large-bold">
          The Work
        </h2>
        <Button variant="tertiary" size="small" onClick={() => goTab('work')}>
          See the Work
        </Button>
      </div>
      {progress(verifiedCount, p.scope.length, `${doneCount} of ${p.scope.length} done by the pro · ${verifiedCount} verified by you${flagCount ? ` · ${flagCount} flagged` : ''}`)}
      <ul className="hc-proj-mini-list">
        {p.scope.map((s) => (
          <li key={s.id} className="hc-small">
            <ScopeMark s={s} verified={verifiedIds.has(s.id)} flagged={!!flags[s.id]} />
            {s.text}
          </li>
        ))}
      </ul>
    </Card>
  );
  const moneySummary = !p.diy && (
    <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-money-sum">
      <div className="hc-proj-card-head">
        <ExplainedTitle k="project-money">
          <h2 id="hc-proj-money-sum" className="hc-large-bold">
            Where Your Money Is
          </h2>
        </ExplainedTitle>
        {p.money.events.length > 0 && (
          <Button variant="tertiary" size="small" onClick={() => goTab('payments')}>
            See Payments
          </Button>
        )}
      </div>
      {p.money.events.length ? (
        <>
          <dl className="hc-proj-money">
            <div>
              <dt className="hc-small hc-muted">Price</dt>
              <dd className="hc-h4">{money(total)}</dd>
            </div>
            <div>
              <dt className="hc-small hc-muted">{p.money.frozen ? 'Frozen' : p.stage === 'done' ? 'Held by HouseCue' : 'Held on your card'}</dt>
              <dd className="hc-h4">{money(p.money.held)}</dd>
            </div>
            <div>
              <dt className="hc-small hc-muted">Paid to the pro</dt>
              <dd className="hc-h4">{money(p.money.paidToPro)}</dd>
            </div>
          </dl>
          <p className="hc-small hc-muted">{p.money.events.find((e) => e.state === 'now' || e.state === 'frozen')?.detail ?? p.money.events[p.money.events.length - 1].title}</p>
        </>
      ) : (
        <p className="hc-medium hc-muted">Nothing is charged yet. When you choose a pro, the price is held on your card and paid only after you check the work and sign off.</p>
      )}
    </Card>
  );

  const noteTarget = { kind: 'project' as const, id: p.id, name: p.title };
  const notesCard = <RecordNotes target={noteTarget} explainer="record-notes" className="" />;

  type ActionRow = { label: string; icon: IconName; onClick: () => void; danger?: boolean };
  const actionRows: ActionRow[] = [
    ...(p.pro ? [{ label: `Message ${p.pro.name}`, icon: 'chat' as IconName, onClick: messageMain }] : []),
    ...(inQuotes.length > 1 && !chosen ? [{ label: 'Compare Quotes', icon: 'orders' as IconName, onClick: () => goTab('quotes') }] : []),
    ...(!p.closed && !chosen && p.phase >= 1 ? [{ label: 'Get More Quotes', icon: 'plus' as IconName, onClick: () => (set((s) => ({ ...s, moreQuotes: Math.min(3, (s.moreQuotes ?? 0) + 1) })), say('Asked one more pro to quote.'), goTab('quotes')) }] : []),
    ...(!p.closed && !chosen && p.phase >= 1 ? [{ label: 'Add a Pro You Know', icon: 'account' as IconName, onClick: () => setDialog('invite') }] : []),
    ...(p.visit && p.phase < 4 ? [{ label: 'Reschedule the Visit', icon: 'calendar' as IconName, onClick: () => setDialog('reschedule') }] : []),
    ...(p.scope.length && p.phase >= 3 ? [{ label: 'Check the Work', icon: 'checklist' as IconName, onClick: () => goTab('work') }] : []),
    { label: 'Add Photos or Files', icon: 'document' as IconName, onClick: () => goTab('documents') },
    ...(!p.closed ? [{ label: 'Edit Project', icon: 'edit' as IconName, onClick: () => setDialog('edit') }] : []),
    ...(p.stage === 'done' && p.pro ? [{ label: 'Book Again', icon: 'service' as IconName, onClick: () => flow.go('C13', '?from=jobs') }] : []),
    ...(!p.closed && p.phase < 3 && !p.diy ? [{ label: p.phase >= 2 ? 'Cancel the Visit' : 'Cancel Project', icon: 'delete' as IconName, onClick: () => setDialog('cancel'), danger: true }] : []),
  ];
  const actionsCard = (
    <Card padding="large" gap={3} aria-labelledby="hc-proj-actions" className="hc-proj-actions-card">
      <h2 id="hc-proj-actions" className="hc-large-bold">
        Actions
      </h2>
      {next.main && <Button fullWidth onClick={next.main.onClick}>{next.main.label}</Button>}
      <ul className="hc-proj-actions">
        {actionRows.filter((r) => !(next.main?.label === 'Message the Pro' && r.icon === 'chat')).map((r) => (
          <li key={r.label}>
            <button type="button" className={['hc-proj-actions__row hc-focus-ring', r.danger && 'hc-proj-actions__row--danger'].filter(Boolean).join(' ')} onClick={r.onClick}>
              <Icon name={r.icon} size={20} />
              <span className="hc-medium">{r.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );

  const overview = mobile ? (
    <div className="hc-proj-stack">
      {detailsCard}
      {vendorCard}
      {workSummary}
      {moneySummary}
      {notesCard}
    </div>
  ) : (
    <div className="hc-proj-overview">
      <div className="hc-proj-stack">
        {detailsCard}
        {vendorCard}
        {workSummary}
        {moneySummary}
        {notesCard}
      </div>
      <div className="hc-proj-side">{actionsCard}</div>
    </div>
  );

  /* ---- Quotes ---- */
  const [compareIds, setCompareIds] = useState<string[] | null>(null);
  const comparable = p.quotes.filter((q) => q.price && q.status !== 'waiting');
  const compared = (compareIds ? comparable.filter((q) => compareIds.includes(q.id)) : comparable.slice(0, 4)).slice(0, 4);
  const prices = comparable.map((q) => q.price!).sort((a, b) => a - b);
  const median = prices.length ? prices[Math.floor(prices.length / 2)] : 0;
  const best = (pickFn: (q: ProjectQuote) => number, low = false) => {
    if (compared.length < 2) return null;
    const vals = compared.map(pickFn);
    const target = low ? Math.min(...vals) : Math.max(...vals);
    return vals.filter((v) => v === target).length === vals.length ? null : target;
  };
  const bestPrice = best((q) => q.price!, true);
  const bestWarranty = best((q) => q.warrantyMonths);
  const bestRating = best((q) => q.rating ?? 0);
  const bestWhen = best((q) => whenRank(q.earliest), true);
  const trustScore = (q: ProjectQuote) => [q.trust.license, q.trust.insurance, q.trust.background === 'clear', q.trust.complaints, q.inNetwork].filter(Boolean).length;
  const bestTrust = best(trustScore);
  const cell = (content: ReactNode, isBest?: boolean) => (
    <td className={isBest ? 'hc-proj-cmp__best' : undefined}>
      {content}
      {isBest && <span className="hc-proj-cmp__tag hc-small-bold">Best</span>}
    </td>
  );
  const toggleCompare = (id: string) => {
    const cur = compared.map((q) => q.id);
    const nextIds = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    if (nextIds.length > 4) return say('Compare up to 4 at a time. Untick one first.');
    if (nextIds.length < 1) return;
    setCompareIds(nextIds);
  };
  const chooseBtn = (q: ProjectQuote) =>
    q.status === 'chosen' ? (
      <StatusPill label="Chosen" tone="success" />
    ) : q.status === 'not-chosen' || q.status === 'declined' ? (
      <StatusPill label={q.status === 'declined' ? 'Declined' : 'Not chosen'} tone="neutral" />
    ) : chosen || p.closed ? null : (
      <Button size="small" disabled={q.trust.background === 'running'} onClick={() => (setChoosing(q), setDialog('choose'))} aria-label={`Choose ${q.pro}, ${money(q.price!)}`}>
        Choose
      </Button>
    );
  const compareTable = compared.length > 0 && (
    <div className="hc-proj-cmp-wrap" tabIndex={0} role="region" aria-label="Quotes side by side">
      <table className="hc-proj-cmp">
        <thead>
          <tr>
            <th scope="col" className="hc-small hc-muted">
              {compared.length} of {comparable.length} quotes
            </th>
            {compared.map((q) => (
              <th key={q.id} scope="col" className={pick?.pick.id === q.id ? 'hc-proj-cmp__pick' : undefined}>
                {pick?.pick.id === q.id && (
                  <span className="hc-proj-cmp__picktag hc-small-bold">
                    <Icon name="agent" size={16} /> Agent’s pick
                  </span>
                )}
                <span className="hc-medium-semibold">{q.pro}</span>
                <span className="hc-small hc-muted">{q.city}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Price</th>
            {compared.map((q) => cell(<><span className="hc-h4">{money(q.price!)}</span>{q.revisedFrom && <span className="hc-small hc-muted"> was <s>{money(q.revisedFrom)}</s></span>}</>, q.price === bestPrice))}
          </tr>
          <tr>
            <th scope="row">Breakdown</th>
            {compared.map((q) => (
              <td key={q.id}>
                <ul className="hc-proj-cmp__lines">
                  {q.lines.map((l) => (
                    <li key={l.label} className="hc-small">
                      <span>{l.label}</span>
                      <span>{money(l.amount)}</span>
                    </li>
                  ))}
                </ul>
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">Included</th>
            {compared.map((q) => (
              <td key={q.id}>
                <ul className="hc-proj-cmp__list">
                  {q.includes.map((x) => (
                    <li key={x} className="hc-small">
                      <Icon name="check" size={16} /> {x}
                    </li>
                  ))}
                </ul>
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">Not included</th>
            {compared.map((q) => (
              <td key={q.id}>
                <ul className="hc-proj-cmp__list hc-proj-cmp__list--out">
                  {q.excludes.map((x) => (
                    <li key={x} className="hc-small">
                      <Icon name="close-small" size={16} /> {x}
                    </li>
                  ))}
                </ul>
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">Warranty</th>
            {compared.map((q) => cell(<span className="hc-small">{q.warranty}</span>, q.warrantyMonths === bestWarranty))}
          </tr>
          <tr>
            <th scope="row">Earliest visit</th>
            {compared.map((q) => cell(<span className="hc-small">{q.earliest ?? '—'}<br /><span className="hc-muted">Takes {q.duration}</span></span>, whenRank(q.earliest) === bestWhen))}
          </tr>
          <tr>
            <th scope="row">Deposit and payment</th>
            {compared.map((q) => (
              <td key={q.id} className={q.inNetwork ? undefined : 'hc-proj-cmp__warn'}>
                <span className="hc-small">{q.deposit}</span>
              </td>
            ))}
          </tr>
          <tr>
            <th scope="row">Checked by HouseCue</th>
            {compared.map((q) => cell(trustRow(q.trust, q.inNetwork), trustScore(q) === bestTrust))}
          </tr>
          <tr>
            <th scope="row">Reviews</th>
            {compared.map((q) => cell(<span className="hc-small"><span className="hc-proj-stars">★ {q.rating ?? '—'}</span> · {q.reviews} reviews<br /><span className="hc-muted">{q.tier}{q.nearbyJobs ? ` · ${q.nearbyJobs} job${q.nearbyJobs === 1 ? '' : 's'} near you` : ''}</span></span>, (q.rating ?? 0) === bestRating))}
          </tr>
          <tr>
            <th scope="row">Things to check</th>
            {compared.map((q) => {
              const checks = checksFor(q, median);
              return (
                <td key={q.id}>
                  {checks.length ? (
                    <ul className="hc-proj-checks">
                      {checks.map((c) => (
                        <li key={c.text} className={`hc-small hc-proj-checks--${c.tone}`}>
                          <Icon name={c.tone === 'good' ? 'success' : c.tone === 'bad' ? 'error' : 'warning'} size={16} /> {c.text}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="hc-small hc-muted">Nothing to flag</span>
                  )}
                </td>
              );
            })}
          </tr>
          <tr>
            <th scope="row">Good until</th>
            {compared.map((q) => (
              <td key={q.id}>
                <span className="hc-small">{q.validUntil ?? '—'}</span>
              </td>
            ))}
          </tr>
          <tr className="hc-proj-cmp__actions">
            <th scope="row">
              <span className="hc-visually-hidden">Actions</span>
            </th>
            {compared.map((q) => (
              <td key={q.id}>
                <div className="hc-proj-cmp__btns">
                  {chooseBtn(q)}
                  {q.trust.background === 'running' && !chosen && <span className="hc-small hc-muted">Once the check clears</span>}
                  <Button variant="secondary" size="small" leadingIcon="chat" onClick={() => messagePro(p, q.pro, q.trade, 'question')}>
                    Ask a Question
                  </Button>
                  {q.status === 'in' && !chosen && (
                    <Button variant="tertiary" size="small" onClick={() => (set((s) => ({ ...s, declinedQuotes: [...(s.declinedQuotes ?? []), q.pro] })), say(`Declined ${q.pro}’s quote. We’ll let them know.`))}>
                      Decline
                    </Button>
                  )}
                </div>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
  const quotesTab = (
    <div className="hc-proj-stack">
      {pick && !chosen && (
        <Card padding={mobile ? 'medium' : 'large'} gap={2} className="hc-proj-pick" aria-labelledby="hc-proj-pick-title">
          <div className="hc-proj-agent hc-proj-agent--plain">
            <Icon name="agent" size={24} />
            <div>
              <h2 id="hc-proj-pick-title" className="hc-large-bold">
                Your agent recommends {pick.pick.pro}, {money(pick.pick.price!)}
              </h2>
              <p className="hc-medium">Because they’re {pick.why.join(', ')}.</p>
              {p.agentNote && <p className="hc-small hc-muted">{p.agentNote}</p>}
            </div>
          </div>
          <div className="hc-proj-row">
            <Button size="small" disabled={pick.pick.trust.background === 'running'} onClick={() => (setChoosing(pick.pick), setDialog('choose'))}>
              Choose {pick.pick.pro}
            </Button>
            <Button variant="secondary" size="small" leadingIcon="chat" onClick={() => messagePro(p, pick.pick.pro, pick.pick.trade, 'question')}>
              Ask a Question
            </Button>
          </div>
        </Card>
      )}
      {chosen && (
        <Banner tone="success" title={`You chose ${chosen.pro}, ${money(chosen.price ?? 0)}`}>
          {p.visit ? `Visit: ${p.visit.when}. ` : ''}The other pros were told, politely. Their quotes stay here for your records.
        </Banner>
      )}
      <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-cmp-title">
        <div className="hc-proj-card-head">
          <ExplainedTitle k="project-compare">
            <h2 id="hc-proj-cmp-title" className="hc-large-bold">
              Compare Quotes
            </h2>
          </ExplainedTitle>
          {!chosen && !p.closed && p.phase >= 1 && (
            <div className="hc-proj-row">
              <Button variant="tertiary" size="small" leadingIcon="plus" onClick={() => (set((s) => ({ ...s, moreQuotes: Math.min(3, (s.moreQuotes ?? 0) + 1) })), say('Asked one more pro to quote.'))}>
                Get More Quotes
              </Button>
              <Button variant="tertiary" size="small" leadingIcon="account" onClick={() => setDialog('invite')}>
                Add a Pro You Know
              </Button>
            </div>
          )}
        </div>
        {comparable.length > 1 && (
          <fieldset className="hc-proj-pickrow">
            <legend className="hc-small hc-muted">Side by side (up to 4)</legend>
            {comparable.map((q) => {
              const on = compared.some((c) => c.id === q.id);
              return (
                <label key={q.id} className={on ? 'hc-proj-chip hc-proj-chip--on' : 'hc-proj-chip'}>
                  <input type="checkbox" checked={on} onChange={() => toggleCompare(q.id)} />
                  <span className="hc-small">
                    {q.pro} · {money(q.price!)}
                  </span>
                </label>
              );
            })}
          </fieldset>
        )}
        {compareTable || <p className="hc-medium hc-muted">{p.phase < 1 ? 'Approve the project to get quotes.' : 'No quotes yet. Your agent will tell you when they come in.'}</p>}
        {comparable.length > 0 && <p className="hc-small hc-muted">Best marks the strongest on each row. Every price is held on your card when you choose, and paid only after you check the work.</p>}
      </Card>
      {waiting.length > 0 && (
        <Card padding={mobile ? 'medium' : 'large'} gap={2} aria-labelledby="hc-proj-waiting">
          <h2 id="hc-proj-waiting" className="hc-large-bold">
            Still Waiting On
          </h2>
          <ul className="hc-proj-waitlist">
            {waiting.map((q) => (
              <li key={q.id}>
                <span className="hc-proj-avatar hc-proj-avatar--small" aria-hidden>
                  {initials(q.pro)}
                </span>
                <span className="hc-proj-waitlist__text">
                  <span className="hc-medium-semibold">{q.pro}</span>
                  <span className="hc-small hc-muted">
                    {q.trade} · ★ {q.rating ?? '—'} · asked {p.quotesDue ? `, due ${p.quotesDue}` : 'today'}
                  </span>
                </span>
                <Button variant="tertiary" size="small" onClick={() => say(`Nudged ${q.pro}. Your agent will follow up too.`)}>
                  Nudge
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card padding={mobile ? 'medium' : 'large'} gap={2} aria-labelledby="hc-proj-tips">
        <h2 id="hc-proj-tips" className="hc-large-bold">
          Choosing the Right Pro
        </h2>
        <ul className="hc-proj-tips">
          <li className="hc-medium">Compare what’s included, not just the price. A low quote that leaves out parts can cost more.</li>
          <li className="hc-medium">Pros on HouseCue are paid from a hold on your card, only after you verify the work.</li>
          <li className="hc-medium">Ask before you choose: when they can come, how long it takes, and what the warranty covers.</li>
        </ul>
      </Card>
    </div>
  );

  /* ---- Work ---- */
  const verify = (s: ScopeItem) =>
    set((st) => {
      const f = { ...(st.flags ?? {}) };
      delete f[s.id];
      return { ...st, verified: [...new Set([...(st.verified ?? []), s.id])], flags: f };
    });
  const unverify = (s: ScopeItem) => set((st) => ({ ...st, verified: (st.verified ?? []).filter((x) => x !== s.id) }));
  const clearFlag = (s: ScopeItem) =>
    set((st) => {
      const f = { ...(st.flags ?? {}) };
      delete f[s.id];
      return { ...st, flags: f };
    });
  const canCheck = p.stage === 'sign-off' || p.stage === 'in-progress';
  const workTab = (
    <div className="hc-proj-stack">
      {p.scope.length > 0 ? (
        <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-check">
          <div className="hc-proj-card-head">
            <ExplainedTitle k="project-checklist">
              <h2 id="hc-proj-check" className="hc-large-bold">
                Work Checklist
              </h2>
            </ExplainedTitle>
            <span className="hc-small hc-muted">From {chosen?.pro ?? p.pro?.name ?? 'the'} quote</span>
          </div>
          {progress(verifiedCount, p.scope.length, `${doneCount} of ${p.scope.length} done by the pro · ${verifiedCount} verified by you${flagCount ? ` · ${flagCount} flagged` : ''}`)}
          <ol className="hc-proj-checklist">
            {p.scope.map((s, i) => {
              const ok = verifiedIds.has(s.id);
              const flag = flags[s.id];
              return (
                <li key={s.id} className={['hc-proj-item', ok && 'hc-proj-item--ok', flag && 'hc-proj-item--flag'].filter(Boolean).join(' ')}>
                  <ScopeMark s={s} verified={ok} flagged={!!flag} large />
                  <div className="hc-proj-item__text">
                    <p className="hc-medium-semibold">
                      {i + 1}. {s.text}
                    </p>
                    <p className="hc-small hc-muted">
                      {s.proDone ? `Pro marked it done ${s.proDone}` : p.phase >= 2 ? 'Not done yet' : 'When the pro does it'}
                      {ok ? ` · Verified by you ${s.verifiedOn ?? 'today'}` : ''}
                    </p>
                    {flag && (
                      <p className="hc-small hc-proj-item__flag">
                        <Icon name="warning" size={16} /> You flagged: {flag}
                      </p>
                    )}
                    {s.photo && s.proDone && (
                      <figure className="hc-proj-item__photo">
                        <ImagePlaceholder label={`Pro’s photo: ${s.text}`} height={mobile ? 120 : 96} />
                      </figure>
                    )}
                  </div>
                  {s.proDone && canCheck && !s.verifiedOn && (
                    <div className="hc-proj-item__actions">
                      {ok ? (
                        <Button variant="tertiary" size="small" onClick={() => unverify(s)}>
                          Undo
                        </Button>
                      ) : (
                        <>
                          <Button size="small" leadingIcon="check" onClick={() => verify(s)} aria-label={`Verify: ${s.text}`}>
                            Verify
                          </Button>
                          {flag ? (
                            <Button variant="tertiary" size="small" onClick={() => clearFlag(s)}>
                              Clear Flag
                            </Button>
                          ) : (
                            <Button variant="secondary" size="small" leadingIcon="warning" onClick={() => (setFlagging(s), setDialog('flag'))} aria-label={`Flag: ${s.text}`}>
                              Flag
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          {p.stage === 'sign-off' && (
            <div className="hc-proj-signoff">
              <p className="hc-medium">
                {allVerified
                  ? `All ${p.scope.length} verified. Sign off and ${money(total)} is paid from the hold: 90% now, 10% in 30 days.`
                  : flagCount
                    ? `${flagCount} flagged. Tell the pro with Something’s Wrong, and they come back to fix it. Nothing is paid meanwhile.`
                    : `Verify the other ${p.scope.length - verifiedCount} to sign off, or sign off anyway if you’re happy.`}
              </p>
              <div className="hc-proj-row">
                <Button onClick={() => setDialog('signoff')} disabled={flagCount > 0}>
                  {allVerified ? `Sign Off and Pay ${money(total)}` : 'Sign Off Anyway'}
                </Button>
                <Button variant="secondary" onClick={() => setDialog('problem')}>
                  Something’s Wrong
                </Button>
              </div>
            </div>
          )}
        </Card>
      ) : (
        <Card padding="large">
          <p className="hc-medium hc-muted">{p.diy ? 'You’re doing this one, so there’s no pro checklist.' : 'The checklist comes from the quote you choose.'}</p>
        </Card>
      )}
      {p.changeOrders.map((c) => (
        <ChangeOrderCard
          key={c.label}
          title={`${c.label} (+${money(c.amount)})`}
          body={`The pro found more to do. If you approve, the new total is ${money(total + c.amount)} and the hold goes up by ${money(c.amount)}.`}
          meta={`From ${p.pro?.name ?? 'the pro'} · Today`}
          status={c.status}
          onApprove={c.status === 'Waiting on you' ? () => (set((s) => ({ ...s, changes: { ...(s.changes ?? {}), [c.label]: 'Approved' } })), say('Change approved. The pro can carry on.')) : undefined}
          onDecline={c.status === 'Waiting on you' ? () => (set((s) => ({ ...s, changes: { ...(s.changes ?? {}), [c.label]: 'Declined' } })), say('Change declined. The pro finishes the original work.')) : undefined}
        />
      ))}
      {p.visit && (
        <Card padding={mobile ? 'medium' : 'large'} gap={2} aria-labelledby="hc-proj-visits">
          <h2 id="hc-proj-visits" className="hc-large-bold">
            Visits
          </h2>
          <div className="hc-proj-visit">
            <Icon name="calendar" size={20} />
            <div>
              <p className="hc-medium-semibold">
                {p.visit.kind} · {p.visit.when}
              </p>
              <p className="hc-small hc-muted">
                {p.pro?.name} · {p.visit.status === 'Booked' ? 'They’ll text when they’re on the way' : p.visit.status}
              </p>
            </div>
            <StatusPill label={p.visit.status} tone={p.visit.status === 'Done' ? 'success' : p.visit.status === 'Missed' ? 'warning' : 'info'} />
          </div>
        </Card>
      )}
    </div>
  );

  /* ---- Payments ---- */
  const paymentsTab = (
    <div className="hc-proj-stack">
      <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-pay">
        <ExplainedTitle k="project-money">
          <h2 id="hc-proj-pay" className="hc-large-bold">
            Where Your Money Is
          </h2>
        </ExplainedTitle>
        {p.money.events.length ? (
          <>
            <dl className="hc-proj-money">
              <div>
                <dt className="hc-small hc-muted">Price</dt>
                <dd className="hc-h4">{money(total)}</dd>
              </div>
              <div>
                <dt className="hc-small hc-muted">{p.money.frozen ? 'Frozen' : p.stage === 'done' ? 'Held by HouseCue' : 'Held on your card'}</dt>
                <dd className="hc-h4">{money(p.money.held)}</dd>
              </div>
              <div>
                <dt className="hc-small hc-muted">Paid to the pro</dt>
                <dd className="hc-h4">{money(p.money.paidToPro)}</dd>
              </div>
              <div>
                <dt className="hc-small hc-muted">Paid with</dt>
                <dd className="hc-medium-semibold">{p.money.method}</dd>
              </div>
            </dl>
            <ol className="hc-proj-flow">
              {p.money.events.map((e) => (
                <li key={e.id} className={`hc-proj-flow__step hc-proj-flow__step--${e.state}`}>
                  <span className="hc-proj-flow__dot" aria-hidden>
                    {e.state === 'done' ? <Icon name="check" size={16} /> : e.state === 'frozen' ? <Icon name="lock" size={16} /> : null}
                  </span>
                  <div>
                    <p className="hc-medium-semibold">{e.title}</p>
                    {e.detail && <p className="hc-small hc-muted">{e.detail}</p>}
                  </div>
                  <span className="hc-small hc-muted hc-proj-flow__date">{e.date}</span>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p className="hc-medium hc-muted">Nothing is charged yet. When you choose a pro, the price is held on your card and paid only after you check the work and sign off.</p>
        )}
      </Card>
      {p.invoice && (
        <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-inv">
          <div className="hc-proj-card-head">
            <h2 id="hc-proj-inv" className="hc-large-bold">
              Invoice {p.invoice.no}
            </h2>
            <StatusPill label={p.invoice.status} tone={p.invoice.status === 'Paid' ? 'success' : p.invoice.status === 'Frozen' ? 'danger' : 'warning'} />
          </div>
          <p className="hc-small hc-muted">
            From {p.pro?.name} · {p.invoice.date}
          </p>
          <table className="hc-proj-invoice">
            <tbody>
              {p.invoice.lines.map((l) => (
                <tr key={l.label}>
                  <th scope="row" className="hc-medium">
                    {l.label}
                  </th>
                  <td className="hc-medium">{money(l.amount)}</td>
                </tr>
              ))}
              <tr className="hc-proj-invoice__total">
                <th scope="row" className="hc-medium-semibold">
                  Total
                </th>
                <td className="hc-medium-semibold">{money(p.invoice.total)}</td>
              </tr>
            </tbody>
          </table>
          <p className="hc-small hc-muted">HouseCue’s {money(p.money.fee)} fee is paid by the pro, not you.</p>
          <div className="hc-proj-row">
            <Button variant="secondary" size="small" leadingIcon="download" onClick={() => say(`Downloaded ${p.invoice!.no}.`)}>
              Download Invoice
            </Button>
            {p.stage === 'done' && (
              <Button variant="tertiary" size="small" leadingIcon="download" onClick={() => say('Downloaded the receipt.')}>
                Download Receipt
              </Button>
            )}
          </div>
        </Card>
      )}
    </div>
  );

  /* ---- Documents ---- */
  const docsTab = (
    <div className="hc-proj-stack">
      <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-photos">
        <h2 id="hc-proj-photos" className="hc-large-bold">
          Photos
        </h2>
        {p.photos.length ? (
          (['Reported', 'Before', 'During', 'After'] as const)
            .filter((ph) => p.photos.some((x) => x.phase === ph))
            .map((ph) => (
              <div key={ph} className="hc-proj-photos">
                <h3 className="hc-medium-semibold">{ph === 'Reported' ? 'From you' : ph}</h3>
                <ul className="hc-proj-photo-grid">
                  {p.photos
                    .filter((x) => x.phase === ph)
                    .map((x) => (
                      <li key={x.id}>
                        <ImagePlaceholder label={x.label} height={mobile ? 110 : 130} />
                        <span className="hc-small hc-muted">By {x.by}</span>
                        {x.id === 'mine' && (
                          <span className="hc-proj-row">
                            <Button variant="tertiary" size="small" onClick={() => set((s) => ({ ...s, photo: false }))}>
                              Remove
                            </Button>
                            <Button variant="tertiary" size="small" onClick={() => say('Photo replaced.')}>
                              Replace
                            </Button>
                          </span>
                        )}
                      </li>
                    ))}
                </ul>
              </div>
            ))
        ) : (
          <p className="hc-medium hc-muted">No photos yet. The pro adds photos as they work.</p>
        )}
        {!p.mine.photo && (
          <div>
            <Button variant="secondary" size="small" leadingIcon="plus" onClick={() => (set((s) => ({ ...s, photo: true })), say('Photo added.'))}>
              Add Photo
            </Button>
          </div>
        )}
      </Card>
      <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-files">
        <h2 id="hc-proj-files" className="hc-large-bold">
          Documents
        </h2>
        {p.files.length ? (
          <ul className="hc-proj-files">
            {p.files.map((f) => (
              <li key={f.id}>
                <span className="hc-proj-files__icon" aria-hidden>
                  <Icon name={f.kind === 'Invoice' || f.kind === 'Receipt' ? 'dollar-sign' : f.kind === 'Warranty' ? 'shield' : 'document'} size={20} />
                </span>
                <span className="hc-proj-files__text">
                  <span className="hc-medium-semibold">{f.name}</span>
                  <span className="hc-small hc-muted">
                    {f.kind} · {f.by} · {f.date}
                  </span>
                </span>
                <Button variant="tertiary" size="small" icon="download" aria-label={`Download ${f.name}`} onClick={() => say(`Downloaded: ${f.name}`)} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="hc-medium hc-muted">Quotes, the invoice, the receipt and the warranty land here.</p>
        )}
        <AttachmentsEditor label="Your files and links" value={p.mine.attachments ?? []} onChange={(v) => set((s) => ({ ...s, attachments: v }))} />
      </Card>
    </div>
  );

  /* ---- Conversations ---- */
  const convos = convosForProject(p.ref, p.quoteId, fresh);
  const convoTab = (
    <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-convos">
      <div className="hc-proj-card-head">
        <h2 id="hc-proj-convos" className="hc-large-bold">
          Conversations
        </h2>
        {p.pro && (
          <Button variant="secondary" size="small" leadingIcon="chat" onClick={messageMain}>
            Message {p.pro.name}
          </Button>
        )}
      </div>
      <ConversationsList convos={convos} empty={p.pro ? `No messages yet. Message ${p.pro.name} about the visit or the work.` : 'When pros quote, each one’s conversation shows here.'} />
    </Card>
  );

  /* ---- History ---- */
  const historyTab = (
    <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-hist">
      <h2 id="hc-proj-hist" className="hc-large-bold">
        History
      </h2>
      <ol className="hc-proj-history">
        {p.history.map((h) => (
          <li key={h.id}>
            <span className={`hc-proj-history__icon hc-proj-history__icon--${h.kind}`} aria-hidden>
              <Icon name={({ request: 'tasks', quote: 'orders', booking: 'calendar', work: 'checklist', money: 'dollar-sign', note: 'agent' } as const)[h.kind]} size={16} />
            </span>
            <div>
              <p className="hc-medium-semibold">{h.title}</p>
              {h.detail && <p className="hc-small">{h.detail}</p>}
              <p className="hc-small hc-muted">
                {h.date}
                {h.by ? ` · ${h.by}` : ''}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </Card>
  );

  const tabs: PageTab[] = [
    { id: 'overview', label: 'Overview', content: overview },
    ...(!p.diy ? [{ id: 'quotes', label: 'Quotes', count: comparable.length || undefined, content: quotesTab }] : []),
    { id: 'work', label: 'Work', count: p.scope.length ? `${verifiedCount}/${p.scope.length}` : undefined, content: workTab },
    ...(!p.diy ? [{ id: 'payments', label: 'Payments', content: paymentsTab }] : []),
    { id: 'documents', label: 'Documents', count: p.files.length + p.photos.length || undefined, content: docsTab },
    { id: 'conversations', label: 'Conversations', count: convos.length || undefined, content: convoTab },
    { id: 'history', label: 'History', content: historyTab },
  ];
  const tabsEl = <PageTabs tabs={tabs} label="Project sections" />;

  /* ---- Pop-ups ---- */
  const close = () => (setDialog(null), setChoosing(null), setFlagging(null));
  const slotsFor = (q: ProjectQuote) => {
    const day = q.earliest ?? 'Mon, Nov 24';
    return [`${day}, 8–10 AM`, `${day}, 1–3 PM`, 'The day after, 9–11 AM'];
  };
  const dialogEl = (() => {
    switch (dialog) {
      case 'edit':
        return (
          <EditProjectDialog
            id={p.id}
            fresh={fresh}
            start={{ title: p.title, category: p.category, priority: p.priority, needBy: p.needBy ?? '', room: p.room === '—' ? '' : p.room, description: p.description, home: edit?.home ?? [], extras: edit?.extras ?? '' }}
            onDone={(m) => (close(), say(m))}
            onCancel={close}
          />
        );
      case 'choose':
        return (
          choosing && (
            <FormDialog
              title={`Choose ${choosing.pro}`}
              description={`${money(choosing.price!)} · ${choosing.warranty}`}
              fields={[{ key: 'slot', label: 'Pick a visit time', field: { kind: 'select', options: slotsFor(choosing) } }]}
              values={{ slot: slotsFor(choosing)[0] }}
              submitLabel={`Choose and Hold ${money(choosing.price!)}`}
              onSave={(v) => {
                set((s) => ({ ...s, chosen: choosing.pro, booked: { when: v.slot, method: 'Visa ending 4242' } }));
                if (p.quoteId) choosePro(p.quoteId, partyFor(choosing.pro, choosing.trade), {});
                close();
                say(`Booked ${choosing.pro} for ${v.slot}. ${money(choosing.price!)} is held on your card.`);
              }}
              onCancel={close}
            >
              <ul className="hc-proj-dialog-list">
                <li className="hc-medium">
                  <Icon name="credit-card" size={20} /> {money(choosing.price!)} is held on your Visa ending 4242, not charged.
                </li>
                <li className="hc-medium">
                  <Icon name="checklist" size={20} /> The pro marks each item done with a photo. You verify, then sign off to pay.
                </li>
                <li className="hc-medium">
                  <Icon name="chat" size={20} /> The other {Math.max(0, inQuotes.length - 1)} pros are told you went with someone else.
                </li>
              </ul>
            </FormDialog>
          )
        );
      case 'decline':
        return (
          <FormDialog
            title="Decline this project?"
            description="Nothing is booked or paid. You can reopen it later."
            fields={[{ key: 'why', label: 'Why', field: { kind: 'select', options: ['I’ll do it myself', 'Not needed anymore', 'Too expensive', 'Something else'] } }]}
            values={{ why: 'Not needed anymore' }}
            submitLabel="Decline"
            submitVariant="destructive"
            onSave={() => (set((s) => ({ ...s, declined: true, approved: false })), close(), say('Declined.'))}
            onCancel={close}
          />
        );
      case 'cancel':
        return (
          <FormDialog
            title={p.phase >= 2 ? 'Cancel the visit?' : 'Cancel this project?'}
            description={p.phase >= 2 ? `${p.pro?.name ?? 'The pro'} is told and the hold on your card is released. Free up to 24 hours before.` : 'Pros who were asked to quote are told. Nothing is paid.'}
            fields={[]}
            values={{}}
            submitLabel={p.phase >= 2 ? 'Cancel the Visit' : 'Cancel Project'}
            submitVariant="destructive"
            cancelLabel="Keep It"
            onSave={() => (set((s) => ({ ...s, cancelled: true })), close(), say('Cancelled. The hold on your card is released.'))}
            onCancel={close}
          />
        );
      case 'reschedule':
        return (
          <FormDialog
            title="Reschedule the visit"
            fields={[{ key: 'slot', label: 'New time', field: { kind: 'select', options: ['Fri, Nov 21, 8–10 AM', 'Fri, Nov 21, 1–3 PM', 'Mon, Nov 24, 9–11 AM'] } }]}
            values={{ slot: 'Fri, Nov 21, 8–10 AM' }}
            submitLabel="Ask for This Time"
            onSave={(v) => (set((s) => ({ ...s, chosen: s.chosen ?? p.pro?.name, booked: { when: v.slot, method: 'Visa ending 4242' } })), close(), say(`Asked ${p.pro?.name ?? 'the pro'} for ${v.slot}.`))}
            onCancel={close}
          />
        );
      case 'flag':
        return (
          flagging && (
            <FormDialog
              title="What isn’t right?"
              description={flagging.text}
              fields={[{ key: 'note', label: 'Tell the pro', field: { kind: 'text', placeholder: 'e.g. Still drips after 2 minutes' } }]}
              values={{ note: '' }}
              submitLabel="Flag It"
              onSave={(v) => (set((s) => ({ ...s, flags: { ...(s.flags ?? {}), [flagging.id]: v.note }, verified: (s.verified ?? []).filter((x) => x !== flagging.id) })), close(), say('Flagged. The pro sees your note.'))}
              onCancel={close}
            />
          )
        );
      case 'signoff':
        return (
          <FormDialog
            title={`Sign off and pay ${money(total)}?`}
            description={allVerified ? `You verified all ${p.scope.length} items.` : `You verified ${verifiedCount} of ${p.scope.length}. Signing off says you’re happy with all of it.`}
            fields={[]}
            values={{}}
            submitLabel={`Sign Off and Pay ${money(total)}`}
            onSave={() => (set((s) => ({ ...s, signedOff: true })), close(), say(`Signed off. ${money(Math.round(total * 0.9))} goes to ${p.pro?.name ?? 'the pro'} now.`), p.pro && setDialog('rate'))}
            onCancel={close}
          >
            <ul className="hc-proj-dialog-list">
              <li className="hc-medium">
                <Icon name="dollar-sign" size={20} /> {money(Math.round(total * 0.9))} is paid to the pro now; {money(total - Math.round(total * 0.9))} in 30 days, in case something comes back.
              </li>
              <li className="hc-medium">
                <Icon name="shield" size={20} /> {chosen?.warranty ?? 'The warranty'} starts today.
              </li>
            </ul>
          </FormDialog>
        );
      case 'problem':
        return (
          <FormDialog
            title="Something’s wrong?"
            description="Payment is frozen and the pro has 2 days to come back and fix it. If they don’t, HouseCue support steps in."
            fields={[{ key: 'note', label: 'What’s wrong', field: { kind: 'text', placeholder: 'e.g. Still drips under the sink' } }]}
            values={{ note: Object.values(flags)[0] ?? '' }}
            submitLabel="Freeze Payment and Tell the Pro"
            submitVariant="destructive"
            onSave={(v) => (set((s) => ({ ...s, problem: v.note || 'The work isn’t right' })), close(), say('Payment frozen. The pro has been asked to come back.'))}
            onCancel={close}
          />
        );
      case 'rate':
        return (
          <FormDialog
            title={`How did ${p.pro?.name ?? 'the pro'} do?`}
            fields={[
              { key: 'stars', label: 'Rating', field: { kind: 'select', options: ['5 stars', '4 stars', '3 stars', '2 stars', '1 star'] } },
              { key: 'review', label: 'A few words (optional)', optional: true, field: { kind: 'text', placeholder: 'On time, tidy, fixed it first go' } },
            ]}
            values={{ stars: '5 stars', review: '' }}
            submitLabel="Send Rating"
            cancelLabel="Not Now"
            onSave={(v) => (set((s) => ({ ...s, rating: Number(v.stars[0]), review: v.review || undefined })), close(), say('Thanks. Your rating helps other homeowners.'))}
            onCancel={close}
          />
        );
      case 'invite':
        return (
          <FormDialog
            title="Add a pro you know"
            description="We’ll send them your job brief and ask for a quote. Their quote shows next to the others."
            fields={[
              { key: 'name', label: 'Business name', field: { kind: 'text', placeholder: 'e.g. Desert Door & Glass' } },
              { key: 'phone', label: 'Phone or email', field: { kind: 'text' } },
            ]}
            values={{ name: '', phone: '' }}
            submitLabel="Ask for a Quote"
            onSave={(v) => (set((s) => ({ ...s, invited: [...(s.invited ?? []), { name: v.name, phone: v.phone }] })), close(), say(`Asked ${v.name} for a quote.`), goTab('quotes'))}
            onCancel={close}
          />
        );
      default:
        return null;
    }
  })();

  if (mobile) {
    return (
      <MobileShell className="hc-proj-host" header={{ title: 'Project', action: pencil || undefined }} bottom={bottomMain ? <BottomActions primaryLabel={bottomMain.label} onPrimary={bottomMain.onClick} /> : undefined}>
        <h1 className="hc-h3">{p.title}</h1>
        <div className="hc-proj-row">
          {pill}
          <span className="hc-small hc-muted">{p.ref}</span>
        </div>
        {toastEl}
        {stepper}
        {nextCard}
        {strip}
        {tabsEl}
        <Fragment key={dialog ?? 'none'}>{dialogEl}</Fragment>
        <NotesPopup target={noteTarget} />
      </MobileShell>
    );
  }
  return (
    <WebShell nav={origin.nav}>
      <div className="hc-proj-page">
        <ConsoleBreadcrumb parent={origin.parent} parentTo={origin.parentTo} trail={origin.trail} current={p.ref} />
        <div className="hc-proj-head">
          <h1 className="hc-h2">{p.title}</h1>
          {pencil}
          {pill}
        </div>
        {toastEl}
        {strip}
        {stepper}
        {nextCard}
        {tabsEl}
      </div>
      {/* Each pop-up starts fresh (Sign Off opens Rate in the same spot) */}
      <Fragment key={dialog ?? 'none'}>{dialogEl}</Fragment>
      <NotesPopup target={noteTarget} />
    </WebShell>
  );
}

/** A checklist item's mark: empty (to do), the pro's tick (done, not checked), your tick (verified) or a flag */
function ScopeMark({ s, verified, flagged, large }: { s: ScopeItem; verified: boolean; flagged: boolean; large?: boolean }) {
  const state = flagged ? 'flag' : verified ? 'ok' : s.proDone ? 'done' : 'todo';
  const label = { flag: 'Flagged', ok: 'Verified', done: 'Done by the pro, not verified', todo: 'Not done yet' }[state];
  return (
    <span className={`hc-proj-mark hc-proj-mark--${state}${large ? ' hc-proj-mark--large' : ''}`} role="img" aria-label={label} title={label}>
      {state === 'ok' && <Icon name="check" size={16} />}
      {state === 'done' && <Icon name="check" size={16} />}
      {state === 'flag' && <Icon name="warning" size={16} />}
    </span>
  );
}
