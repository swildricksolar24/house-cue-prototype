import { Fragment, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { RequiredMark } from '../../../components/Input/Input';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Card } from '../../../components/Card/Card';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { draftOf, projectReviewId, readReviews, saveReview } from '../../feedback/feedback';
import { ReviewDialog } from '../../feedback/ReviewForm';
import { ConversationsList } from '../../messages/ConversationsList';
import { convosForProject, reopenQuote, useMessagesChanged } from '../../messages/store';
import { useQuestionsChanged } from '../../questions/store';
import { AgreedAnswers } from './_quote-questions';
import { useDemoActions } from '../../prototype/DemoTools';
import { useNewUser } from '../../prototype/newUser';
import { screenPath } from '../../prototype/journeys';
import { getOwnerJob, saveBookedJob, updateOwnerJob } from '../../prototype/ownerJobs';
import { usePrototype } from '../../prototype/PrototypeContext';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { ExplainedTitle } from '../../shells/Explainer';
import { FormDialog } from '../../shells/EditDialog';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { AgentFeedbackDialog, type FeedbackOn } from './_agent-feedback';
import { PageTabs, type PageTab } from './_page-tabs';
import { AccessDialog, AfterCard, AgentUpdate, GoalsDialog, LateNote, PlanCard, ProjectAsk, ReadyCard, SayDialog, UpdatesTab } from './_project-agent';
import { EditProjectDialog } from './_project-dialog';
import { getProjectEdit, saveProjectEdit, useProjectEdits } from './_project-edits';
import { DeadlineDialog, deadlineLine, shortDay, tellVendors, toldText } from './_request-changes';
import { RecordSteps } from './_record-steps';
import { tenantJobList } from './_tenant-jobs';
import { useAllProjects } from './_tenant-jobs-list';
import { findProjectBase, PHASES, phaseLabel, projectMoney as money, setProjectState, type Project, type ScopeItem } from './_project-data';
import {
  AboutCard,
  ActionsCard,
  Field,
  initials,
  linksShown,
  messagePro,
  NextCard,
  projectPath,
  recordOrigin,
  Steps,
  Strip,
  switchTo,
  TrustRow,
  withEdit,
  type ActionRow,
  type Next,
} from './_project-parts';
import { withLog, withUpdate } from './_project-state';
import { isQuiet } from './_quiet';
import { QuietList } from './_quiet-ui';
import {
  allVerified as checkedAll,
  arrive,
  askLater,
  canWrite,
  comeBack,
  draftSay,
  effectOf,
  finish,
  itemDone,
  onTheWay,
  quietables,
  quietNeed,
  readyFor,
  rightChecks,
  record,
  sampleChange,
  sampleLater,
  sendSay,
  suggestChange,
  underWay,
  waitingChange,
  watchOn,
  type Say,
} from './_project-watch';
import { InviteDialog, joinedNext, OwnUpdate, ProtectDialog, TrackingCard, TrackingQuestions, TrackingWork, VendorDialog } from './_project-outside';
import { AgentCheck, ChangeCard, FixCard, PriceCard, RightCard } from './_project-work';
import { requestKinds } from './_request-quotes';
import { bestVendors } from './_vendor-picker';
import { canBecomeTask, ConvertProjectDialog } from './_convert-project';
import { NotesPopup, RecordNotes } from './_record-notes';
import { AttachmentsEditor } from './_task-attachments';
import { setTaskOff, useTasks } from './_tasks';
import './C79-portfolio-dashboard.css';

/*
 * Review change (project page; quotes and projects are separate): one page for a project from booked to paid (C18
 * ?job=<id>, once a vendor is chosen; before that it's a quote request, _quote-page.tsx). The top says where it is and
 * what's next (a stepper, Booked → Work → Verify → Paid, and a Next Step card with the one thing to do). The tabs hold
 * everything else: Overview (what it's about, your pro and the quote you accepted, the work and the money at a glance,
 * notes, actions), Plan (goals, every step and what moved, getting ready, questions for the pro), Work (the pro marks each
 * item done with a photo, your agent looks at it, you verify it or flag it; how you'll know it was done right; extra
 * charges; then sign off), Payments (the price so far, where your money is, the invoice), Updates (everything said and done,
 * word for word), Conversations and Documents (photos before, during and after; the quote, invoice, receipt, warranty).
 * Your agent watches it (_project-watch.ts, its cards in _project-agent.tsx and _project-work.tsx) and leads Overview with
 * its update. The pro moves the work along from their job page (vendor/_pro-live-work.tsx), or the helper menu does. A project booked directly (Book Again, a service plan) has no quote. If the vendor
 * falls through, Pick Another Vendor reopens the quote. A project always has a pro: to do the work yourself, Convert to Task
 * (_convert-project.tsx) cancels the visit and closes it. Opened from a property (from=property) it stays in that property.
 * Review change (Tracking Only): with a vendor who isn't on HouseCue, Overview leads with what it doesn't do and inviting them
 * (_project-outside.tsx), the stepper and Conversations are left out, and the work is yours to check with your own photos.
 */

/* ---------------- The page ---------------- */

const WANTS = ['Come Back and Fix It', 'Money Back for That Part', 'Someone Else to Finish It'];

type Dialog = null | 'edit' | 'deadline' | 'flag' | 'signoff' | 'problem' | 'rate' | 'cancel' | 'reschedule' | 'again' | 'say' | 'goals' | 'access' | 'back' | 'agent-feedback' | 'convert' | 'invite' | 'vendor' | 'protect';

export function ProjectPage({ project: raw }: { project: Project }) {
  const { device } = usePrototype();
  const mobile = device === 'mobile';
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { all: tasks } = useTasks();
  const taskTitle = tasks.find((t) => t.id === params.get('task'))?.title;
  const origin = recordOrigin(params, taskTitle, false);
  const fresh = useNewUser() === 'homeowner';
  useMessagesChanged();
  useQuestionsChanged();
  const edit = useProjectEdits()[raw.id];
  const p = withEdit(raw, edit);
  const myReview = readReviews(fresh).find((r) => r.id === projectReviewId(p.id));
  const set = (change: Parameters<typeof setProjectState>[1]) => setProjectState(p.id, change);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [flagging, setFlagging] = useState<ScopeItem | null>(null);
  const [saying, setSaying] = useState<Say | null>(null);
  const [feedbackOn, setFeedbackOn] = useState<FeedbackOn>('watch');
  // Just made from a quote (Choose on its page): say so once
  const justBooked = params.get('booked') === '1';
  const [toast, setToast] = useState(justBooked && p.pro && p.added ? `Project ${p.ref} added with ${p.pro.name}${p.visit ? `, visit ${p.visit.when}` : ''}`.replace(/\.?$/, '.') : justBooked && p.pro ? `${p.pro.name} is booked${p.visit ? ` for ${p.visit.when}` : ''}. This is now project ${p.ref}.` : '');
  useEffect(() => {
    if (!justBooked) return;
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('booked');
        return next;
      },
      { replace: true },
    );
  }, [justBooked, setParams]);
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

  const chosen = p.quotes.find((q) => q.status === 'chosen');
  const doneCount = p.scope.filter((s) => s.proDone).length;
  const verifiedIds = new Set([...(p.mine.verified ?? []), ...p.scope.filter((s) => s.verifiedOn).map((s) => s.id)]);
  const verifiedCount = p.scope.filter((s) => verifiedIds.has(s.id)).length;
  const flags = p.mine.flags ?? {};
  const flagCount = Object.keys(flags).length;
  const allVerified = checkedAll(p);
  const total = p.total;
  const change = waitingChange(p);
  // Your agent writes to the pro: you see the message first, unless you told it to go ahead
  const sent = (s: Say, words?: string) => (sendSay(p, s, words), say(`${s.title}. It’s in Updates, word for word.`));
  const speak = (kind: Say['kind'], on?: string) => {
    const s = draftSay(p, kind, on);
    if (p.mine.voice === 'tell' && !p.selfRun) return sent(s);
    setSaying(s);
    setDialog('say');
  };
  const tellAgent = (on: FeedbackOn) => (setFeedbackOn(on), setDialog('agent-feedback'));
  const handOver = () => {
    if (getOwnerJob(p.id)) updateOwnerJob(p.id, { agent: true });
    else saveProjectEdit(p.id, { ...edit, request: { ...edit?.request, agent: true } });
    say('Your agent is watching this one now.');
  };
  const moveVisit = (when: string, title: string) => {
    if (canWrite(p) && p.visit) tellVendors(p, [`New visit time: ${when}.`]);
    record(p, { by: 'you', title, detail: when }, (s) => ({ ...s, late: undefined, checkin: undefined, movedFrom: p.visit && p.visit.when !== when ? (s.movedFrom ?? p.visit.when) : s.movedFrom, booked: { when, method: 'Visa ending 4242' } }));
  };
  const takeLater = () => (moveVisit(p.mine.late!.when, 'Agreed to a new time'), say(`The visit is now ${p.mine.late!.when}.`));
  const answerTheChange = (label: string, answer: 'Approved' | 'Declined') => {
    if (canWrite(p)) tellVendors(p, [`${answer} the change: ${label}.`]);
    record(p, { by: 'you', title: `${answer} the change: ${label}` }, (s) => ({ ...s, changes: { ...(s.changes ?? {}), [label]: answer } }));
    say(answer === 'Approved' ? 'Approved. The pro can carry on.' : 'Declined. The pro finishes the work you agreed.');
  };
  const isFixed = () => (record(p, { by: 'you', title: 'Said it’s fixed', detail: 'Ready to check again' }, (s) => ({ ...s, fixed: true, flags: {}, verified: [], checkin: undefined })), goTab('work'), say('Good. Check the work again, then sign off.'));

  // Prototype: the pro's side of it, for the helper menu (Copperwick can do it from their job page, V12)
  const toDo = p.scope.find((s) => !s.proDone);
  const booked = underWay(p) && !!p.pro && !p.payDirect && p.phase === 2 && !!p.visit;
  const network = p.outside && !p.closed ? p.mine.network : undefined;
  useDemoActions([
    ...(Object.values(p.mine.quiet ?? {}).some((q) => q.until) ? [{ label: 'Snooze Ends', onClick: () => (set((s) => ({ ...s, quiet: Object.fromEntries(Object.entries(s.quiet ?? {}).filter(([, q]) => !q.until)) })), say('The snooze is over. It needs you again.')) }] : []),
    // A vendor you invited: they sign up, then pass the checks and accept this job
    ...(network === 'invited' ? [{ label: 'Vendor Signs Up', onClick: () => (record(p, { by: 'pro', title: 'Signed up on HouseCue', detail: 'HouseCue is checking their license and insurance' }, (s) => ({ ...s, network: 'checking' })), say(`${p.pro!.name} signed up. We’re checking them now.`)) }] : []),
    ...(network === 'checking' ? [{ label: 'Vendor Passes and Accepts', onClick: () => (record(p, { by: 'pro', title: 'Joined HouseCue and accepted this job', detail: 'License and insurance checked' }, (s) => ({ ...s, network: 'in', verified: undefined })), say(`${p.pro!.name} is on HouseCue now, and accepted this job.`)) }] : []),
    ...(booked && !p.mine.work?.way && p.stage !== 'needs-access' ? [{ label: 'Pro Is on the Way', onClick: () => (onTheWay(p), say(`${p.pro!.name} is on the way.`)) }] : []),
    ...(booked && p.stage !== 'needs-access' ? [{ label: 'Pro Arrives', onClick: () => (arrive(p), say(`${p.pro!.name} has started work.`)) }] : []),
    ...(booked && !p.mine.late && !p.mine.work?.way ? [{ label: 'Pro Runs Late', onClick: () => (askLater(p, sampleLater(p), 'An earlier job is taking longer than we planned.'), say(`${p.pro!.name} asked to come later.`)) }] : []),
    ...(p.stage === 'in-progress' && toDo ? [{ label: 'Pro Finishes an Item', onClick: () => (itemDone(p, toDo, true), say(`Done: ${toDo.text}.`)) }] : []),
    ...(p.stage === 'in-progress' && !change && !p.mine.extra ? [{ label: 'Pro Asks for More', onClick: () => (suggestChange(p, sampleChange(p)), say(`${p.pro!.name} asked to add something.`)) }] : []),
    // Not while a charge is waiting on you: nothing's left open when you sign off
    ...(p.stage === 'in-progress' && !change ? [{ label: 'Pro Finishes the Work', onClick: () => (finish(p), say(`${p.pro!.name} says it’s done.`)) }] : []),
    ...(p.stage === 'disputed' ? [{ label: 'Pro Comes Back', onClick: () => (comeBack(p), say(`${p.pro!.name} came back to fix it.`)) }] : []),
  ]);
  const messageMain = () => p.pro && messagePro(p, p.pro.name, p.pro.trade);
  // A vendor not on HouseCue is phoned or emailed; the rest have a chat
  const canReach = !p.outside || !!(p.pro?.phone || p.pro?.email);
  const contact = () => {
    if (!p.outside) return messageMain();
    window.location.href = p.pro?.phone ? `tel:${p.pro.phone}` : `mailto:${p.pro?.email}`;
  };
  const from = params.get('from') === 'property' ? 'property' : params.get('from') === 'home' ? 'home' : 'jobs';
  const seeQuote = () => navigate(switchTo(params, 'quote'));
  /** The vendor fell through: their booking comes off and the quote is open again, with the other quotes still in it */
  const pickAnother = () => {
    const name = p.pro?.name;
    const left = p.quotes.some((q) => q.price && q.pro !== name && (q.status === 'not-chosen' || q.status === 'in'));
    set((s) =>
      withLog(
        { ...s, requote: true, chosen: undefined, booked: undefined, cancelled: false, work: undefined, late: undefined, extra: undefined, pushed: undefined, changes: undefined, proof: undefined, checkin: undefined, movedFrom: undefined, verified: undefined, flags: undefined, right: undefined, declinedQuotes: [...(s.declinedQuotes ?? []), ...(name ? [name] : [])], invited: left ? s.invited : [...(s.invited ?? []), ...bestVendors(false, requestKinds(p), p.priorities, [...p.quotes.map((q) => q.pro), ...(name ? [name] : [])], 1).map((x) => ({ name: x.name, by: 'agent' as const }))] },
        'You reopened the quote',
        name && `${name}’s visit was cancelled`,
      ),
    );
    if (getOwnerJob(p.id)) updateOwnerJob(p.id, { stage: 'finding', proId: undefined, proName: undefined, visit: undefined });
    if (p.quoteRef) reopenQuote(p.quoteRef);
    navigate(switchTo(params, 'quote', { tab: 'compare' }));
  };

  /* ---- What's next: the one thing to do now ---- */
  const markDone = () => (record(p, { by: 'you', title: 'Marked the work done' }, (s) => ({ ...s, work: { started: true, finished: true }, signedOff: true, doneDirect: true })), say('Marked done. Rate them while it’s fresh; only you see it.'), setDialog('rate'));
  const next: Next = (() => {
    switch (p.stage) {
      case 'scheduled':
        if (p.joined && p.payDirect)
          return joinedNext(p, { label: `Hold ${money(total)} on Your Card`, onClick: () => setDialog('protect') }, { label: 'Add the Agreed Price', onClick: () => setDialog('edit') }, { label: 'Message the Pro', onClick: messageMain });
        // Added with a vendor you'd picked, its visit not set yet
        if (p.added && !p.visit)
          return {
            ask: 'visit',
            icon: 'calendar',
            tone: 'action',
            title: 'Set the visit time',
            body: <>Agree a time with {p.pro?.name ?? 'your vendor'}, then add it here so it’s on your calendar.</>,
            main: { label: 'Set the Visit Time', onClick: () => setDialog('reschedule') },
            second: canReach ? { label: p.outside ? 'Contact the Vendor' : 'Message the Pro', onClick: contact } : undefined,
          };
        if (p.mine.late)
          return {
            ask: `late:${p.mine.late.when}`,
            icon: 'schedule',
            tone: 'action',
            title: `${p.pro?.name} asked to come ${p.mine.late.when} instead`,
            body: <>“{p.mine.late.why}” {effectOf(p, p.mine.late.when)}</>,
            main: { label: 'That Works', onClick: takeLater },
            second: { label: 'Pick Another Time', onClick: () => setDialog('reschedule') },
          };
        if (p.mine.work?.way) return { icon: 'service', tone: 'wait', title: `${p.pro?.name} is on the way`, body: <>{p.mine.access ? `They have how to get in: ${p.mine.access.how.toLowerCase()}.` : 'Say how they get in, if you won’t be home.'}</>, main: { label: 'Message the Pro', onClick: messageMain }, second: p.mine.access ? undefined : { label: 'Say How They Get In', onClick: () => setDialog('access') } };
        return {
          icon: 'calendar',
          tone: 'wait',
          title: p.visit ? `Visit booked: ${p.visit.when}` : 'Visit booked',
          body: <>{p.pro?.name ?? 'Your pro'} {p.outside ? 'isn’t on HouseCue. Check the work yourself before you pay them.' : 'will mark each item done with a photo.'} {p.money.held ? `${money(p.money.held)} is held on your card, not charged.` : ''}</>,
          main: canReach ? { label: p.outside ? 'Contact the Vendor' : 'Message the Pro', onClick: contact } : undefined,
          second: p.outside ? { label: 'Mark the Work Done', onClick: markDone } : { label: 'Reschedule', onClick: () => setDialog('reschedule') },
        };
      case 'needs-access':
        return { ask: 'access', icon: 'warning', tone: 'problem', title: 'The pro couldn’t get in', body: 'Pick a new time so they can come back.', main: { label: 'Reschedule', onClick: () => setDialog('reschedule') }, second: { label: 'Message the Pro', onClick: messageMain } };
      case 'in-progress':
        if (change)
          return {
            ask: `change:${change.label}:${change.amount}`,
            icon: 'dollar-sign',
            tone: 'action',
            title: change.amount ? `${p.pro?.name} wants to add ${money(change.amount)}` : `${p.pro?.name} can add this at no charge`,
            body: <>{change.label}. {change.why} Nothing extra starts until you answer.</>,
            main: { label: 'Review Change', onClick: () => goTab('work') },
            second: { label: 'Message the Pro', onClick: messageMain },
          };
        return {
          icon: 'service',
          tone: 'wait',
          title: `${p.pro?.name ?? 'The pro'} is working on it`,
          body: <>{doneCount} of {p.scope.length} items done so far. You’ll check each one when they finish.</>,
          main: { label: 'See the Work', onClick: () => goTab('work') },
          second: { label: 'Message the Pro', onClick: messageMain },
        };
      case 'sign-off':
        return {
          ask: allVerified ? 'signoff' : 'check',
          icon: 'checklist',
          tone: 'action',
          title: allVerified ? 'Everything is verified. Sign off to pay.' : `Check the work: ${verifiedCount} of ${p.scope.length} verified`,
          body: allVerified ? <>{money(total)} is paid from the hold on your card: 90% now, 10% in 30 days.</> : <>{p.scope.every((s) => s.photo) ? 'The pro marked every item done, with photos.' : 'The pro marked every item done, but not all have a photo.'} Verify each one, or flag what isn’t right. Nothing is paid until you sign off.</>,
          main: allVerified ? { label: `Sign Off and Pay ${money(total)}`, onClick: () => setDialog('signoff') } : { label: 'Check the Work', onClick: () => goTab('work') },
          second: { label: 'Something’s Wrong', onClick: () => setDialog('problem') },
        };
      case 'disputed':
        return {
          ask: 'fix',
          icon: 'warning',
          tone: 'problem',
          title: 'Payment frozen while it’s sorted out',
          body: <>{p.mine.problem ? `You reported: “${p.mine.problem}”. ` : ''}{p.pro?.name ?? 'The pro'} has 2 days to come back and fix it. {money(p.money.held)} stays on hold.</>,
          main: { label: 'See Fix Plan', onClick: () => goTab('work') },
          second: { label: 'Message the Pro', onClick: messageMain },
        };
      case 'done':
        return {
          icon: 'success',
          tone: 'done',
          title: p.mine.rating ? `Done. You rated ${p.pro?.name} ${p.mine.rating} stars.` : p.mine.doneDirect ? 'Done' : 'Done and paid',
          body: p.mine.doneDirect ? <>You marked it done. Keep their invoice and warranty in Documents.</> : <>{p.warranty ? `Covered by ${p.warranty.label}, until ${p.warranty.until}.` : ''} {p.money.holdback ? `${money(p.money.holdback.amount)} goes to the pro on ${p.money.holdback.until}.` : ''}</>,
          main: p.mine.rating || !p.pro ? { label: 'See Payments', onClick: () => goTab('payments') } : { label: `Rate ${p.pro.name}`, onClick: () => setDialog('rate') },
          second: p.pro && !p.outside && !p.joined ? { label: 'Book Again', onClick: () => setDialog('again') } : undefined,
        };
      // Cancelled (or declined): pick another vendor from its quote, or bring it back
      default: {
        const back = { label: p.mine.cancelled ? 'Undo Cancel' : 'Reopen', onClick: () => set((s) => ({ ...s, declined: false, reopened: true, cancelled: false, toTask: undefined })) };
        if (p.mine.toTask) {
          // A task made for it is turned off again; one it came from stays on your list, with the pro on it
          const made = tasks.find((t) => t.id === p.mine.toTask && t.source === 'From a project');
          return {
            icon: 'tasks',
            tone: 'done',
            title: 'This is a task now, yours to do',
            body: <>{p.pro?.name ?? 'The pro'}’s visit is cancelled{p.payDirect || !p.price ? '' : ' and the hold on your card is released'}. The work is on your Tasks list.</>,
            main: { label: 'See the Task', onClick: () => navigate(`${screenPath('C12')}?task=${encodeURIComponent(p.mine.toTask!)}${from === 'property' ? '&from=property' : ''}`) },
            second: { label: 'Bring Back the Project', onClick: () => (made && setTaskOff(fresh, made, true), back.onClick(), say(`The project is back${made ? `, and task ${made.ref} is turned off` : ''}.`)) },
          };
        }
        return {
          icon: 'close',
          tone: 'done',
          title: p.mine.cancelled && p.added ? 'You cancelled this project' : p.mine.cancelled ? `You cancelled ${p.pro?.name ?? 'the pro'}’s visit` : 'Declined',
          body: p.mine.cancelled ? <>{p.payDirect || !p.price ? 'Nothing was charged.' : 'The hold on your card is released.'}{p.quoteRef ? ' Still need it done? Reopen the quote and pick another vendor.' : ''}</> : (p.declineReason ?? 'Nothing was booked or paid.'),
          main: p.quoteRef && p.mine.cancelled ? { label: 'Pick Another Vendor', onClick: pickAnother } : back,
          second: p.quoteRef && p.mine.cancelled ? back : undefined,
        };
      }
    }
  })();

  // The phone's bottom button: the next step, unless it only opens the tab you're on
  const bottomMain = params.get('tab') === 'work' && next.main && /^((See|Check) the Work|Review Change|See Fix Plan)$/.test(next.main.label) ? undefined : next.main;

  /* ---- Header pieces ---- */
  const pill = (
    <>
      <StatusPill label={p.status} tone={p.tone} />
      {p.outside && <StatusPill label="Tracking Only" tone="neutral" />}
    </>
  );
  const pencil = !p.closed && (
    <Button variant="tertiary" size="small" icon="edit" aria-label="Edit project" title="Edit project" className="hc-proj-pencil" onClick={() => setDialog('edit')} />
  );
  const at = p.phase - 2;
  const strip = (
    <Strip
      mobile={mobile}
      items={[
        ['schedule', 'Stage', p.phase < 0 ? (p.mine.cancelled ? 'Cancelled' : 'Declined') : p.outside ? p.status : phaseLabel(p, at), p.phase < 0 ? undefined : p.outside ? 'Tracking only' : `Step ${at + 1} of ${PHASES.length}`],
        ['account', p.outside ? 'Vendor' : 'Pro', p.pro?.name ?? 'Not chosen yet', p.outside ? 'Not on HouseCue' : p.pro ? [p.pro.rating && `★ ${p.pro.rating}`, p.pro.trade].filter(Boolean).join(' · ') : undefined],
        ['calendar', 'Visit', p.visit?.when ?? 'Not booked', p.visit?.status],
        ['dollar-sign', p.price || p.added ? 'Price' : 'Budget', p.price ? money(total) : p.added ? 'Not set yet' : (p.budget ?? '—'), p.price ? (p.payDirect ? 'You pay them directly' : p.stage === 'done' ? 'Paid' : p.money.held ? 'Held, not charged' : undefined) : undefined],
        // The quote's deadline carries over, and can still change
        p.needBy || !p.closed ? ['flag', 'Deadline', p.needBy ? shortDay(p.needBy) : 'Not set', p.priority === 'High' ? 'High priority' : undefined, p.closed ? undefined : { label: p.needBy ? 'Change the deadline' : 'Add a deadline', onClick: () => setDialog('deadline') }] : ['clock', p.added ? 'Added' : 'Reported', p.reported],
      ]}
    />
  );
  const stepper = at >= 0 && !p.outside && !p.mine.doneDirect && (
    <Steps
      mobile={mobile}
      label="Where this project is"
      at={at}
      finished={p.stage === 'done'}
      steps={PHASES.map((_, i) => ({
        name: phaseLabel(p, i),
        sub: [p.visit?.when.split(',').slice(0, 2).join(',') ?? '', p.scope.length && at >= 1 ? `${doneCount}/${p.scope.length} done` : '', at >= 2 ? `${verifiedCount}/${p.scope.length} verified` : '', p.stage === 'done' ? money(total) : ''][i],
      }))}
    />
  );
  // Review change (Snooze and Ignore): the step goes away with its ask, and what you just put away takes its place
  const watch = watchOn(p);
  const ask = watch?.needs.find((n) => n.id === next.ask);
  const nextCard = (
    <>
      {watch && <QuietList key={p.id} only="new" items={quietables(p, [...watch.needs, ...watch.quiet])} />}
      {!(next.ask && isQuiet(p.mine.quiet?.[next.ask])) && <NextCard key={next.title} next={next} mobile={mobile} quiet={ask && ((q) => quietNeed(p, ask, q))} />}
    </>
  );
  const toastEl = toast && (
    <Banner tone="success" title={toast} onClose={() => setToast('')}>
      {null}
    </Banner>
  );

  /* ---- Overview ---- */
  const detailsCard = <AboutCard p={p} title="What It’s About" explainer="project-about" number={p.ref} extras={edit?.extras} mobile={mobile} />;

  const vendorCard = (
    <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-pro">
      {p.outside ? (
        <div className="hc-proj-card-head">
          <h2 id="hc-proj-pro" className="hc-large-bold">
            Your Vendor
          </h2>
          {!p.closed && (
            <Button variant="secondary" size="small" leadingIcon="edit" onClick={() => setDialog('vendor')}>
              Edit Vendor
            </Button>
          )}
        </div>
      ) : (
        <ExplainedTitle k="project-pro">
          <h2 id="hc-proj-pro" className="hc-large-bold">
            Your Pro
          </h2>
        </ExplainedTitle>
      )}
      {p.pro && p.outside ? (
        <>
          <div className="hc-proj-pro">
            <span className="hc-proj-avatar" aria-hidden>
              {initials(p.pro.name)}
            </span>
            <div className="hc-proj-pro__text">
              <p className="hc-medium-semibold">{p.pro.name}</p>
              <p className="hc-small hc-muted">Added by you · not on HouseCue</p>
            </div>
          </div>
          <p className="hc-medium hc-muted">HouseCue hasn’t checked their license or insurance, so ask to see both. You pay them directly.</p>
          {canReach && (
            <dl className="hc-proj-fields">
              {p.pro.contactName && <Field label="Contact Name" value={p.pro.contactName} />}
              {p.pro.phone && <Field label="Phone" value={<a className="hc-link" href={`tel:${p.pro.phone}`}>{p.pro.phone}</a>} />}
              {p.pro.email && <Field label="Email" value={<a className="hc-link" href={`mailto:${p.pro.email}`}>{p.pro.email}</a>} />}
            </dl>
          )}
        </>
      ) : p.pro ? (
        <>
          <div className="hc-proj-pro">
            <span className="hc-proj-avatar" aria-hidden>
              {initials(p.pro.name)}
            </span>
            <div className="hc-proj-pro__text">
              <p className="hc-medium-semibold">{p.pro.name}</p>
              <p className="hc-small hc-muted">
                {[p.pro.trade, p.pro.city, p.pro.since].filter(Boolean).join(' · ')}
              </p>
              <p className="hc-small">
                {p.pro.rating ? <><span className="hc-proj-stars">★ {p.pro.rating}</span> ({p.pro.reviews} reviews)</> : 'New to HouseCue, no reviews yet'} · <StatusPill label={p.pro.tier} tone={p.pro.tier === 'Preferred' ? 'success' : p.pro.tier === 'Approved' ? 'info' : 'warning'} />
              </p>
            </div>
          </div>
          <TrustRow trust={p.pro.trust} inNetwork={p.pro.inNetwork} held={!p.payDirect} />
          <dl className="hc-proj-fields">
            {p.pro.contactName && <Field label="Contact Name" value={p.pro.contactName} />}
            {p.pro.phone && <Field label="Phone" value={<a className="hc-link" href={`tel:${p.pro.phone}`}>{p.pro.phone}</a>} />}
            {p.pro.email && <Field label="Email" value={<a className="hc-link" href={`mailto:${p.pro.email}`}>{p.pro.email}</a>} />}
            <Field label="Jobs with you" value={p.pro.jobsWithYou ? `${p.pro.jobsWithYou} before this one` : 'This is the first'} />
            {p.pro.replies && <Field label="Replies" value={p.pro.replies} />}
            {/* The quote you accepted, or that there wasn't one */}
            {!p.quoteRef ? (
              <Field label="Quote" value={p.upkeep ? 'None · part of your care plan' : p.added ? 'None · added by you' : 'None · booked directly'} />
            ) : (
              <Field
                label="Accepted quote"
                value={
                  <>
                    <button type="button" className="hc-link hc-focus-ring" onClick={seeQuote}>
                      {p.quoteRef}
                    </button>
                    {chosen ? ` · ${money(chosen.price ?? 0)} · ${chosen.warranty}` : ''}
                  </>
                }
              />
            )}
          </dl>
          <div className="hc-proj-row">
            <Button variant="secondary" size="small" leadingIcon="chat" onClick={messageMain}>
              Message
            </Button>
            {p.pro.phone && (
              <Button variant="secondary" size="small" leadingIcon="phone" onClick={() => (window.location.href = `tel:${p.pro!.phone}`)}>
                Call
              </Button>
            )}
            {p.quoteRef && (
              <Button variant="tertiary" size="small" leadingIcon="quote" onClick={seeQuote}>
                See the Quote
              </Button>
            )}
          </div>
        </>
      ) : (
        <p className="hc-medium hc-muted">No pro on this one.</p>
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
  const workSummary = p.scope.length > 0 && !p.outside && !p.mine.doneDirect && (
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
  const noMoney = p.payDirect
    ? `${p.mine.doneDirect ? 'You paid' : 'You pay'} ${p.pro?.name ?? 'them'} directly${p.price ? `: ${money(total)} agreed` : ''}. HouseCue doesn’t hold or send this payment${p.joined && !p.closed ? ' until you put it on hold' : ', so it isn’t protected'}.`
    : p.added && !p.price
      ? 'No price yet. Add it with Edit Project once you’ve agreed one; it’s held on your card and paid only when you sign off.'
      : 'Nothing is charged yet. The price is held on your card when a visit is booked, and paid only after you check the work and sign off.';
  const moneySummary = (
    <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-money-sum">
      <div className="hc-proj-card-head">
        {p.payDirect ? (
          <h2 id="hc-proj-money-sum" className="hc-large-bold">
            Payment
          </h2>
        ) : (
          <ExplainedTitle k="project-money">
            <h2 id="hc-proj-money-sum" className="hc-large-bold">
              Where Your Money Is
            </h2>
          </ExplainedTitle>
        )}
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
        <p className="hc-medium hc-muted">{noMoney}</p>
      )}
    </Card>
  );

  const noteTarget = { kind: 'project' as const, id: p.id, name: p.title };
  const notesCard = <RecordNotes target={noteTarget} explainer="record-notes" className="" />;

  const agentCard = p.outside ? <TrackingCard p={p} padding={mobile ? 'medium' : 'large'} onTab={goTab} onInvite={() => setDialog('invite')} /> : <AgentUpdate p={p} padding={mobile ? 'medium' : 'large'} onTab={goTab} onCheckIn={() => speak('checkin')} onFeedback={tellAgent} onHandOver={handOver} />;
  const afterCard = p.stage === 'done' && p.pro && !p.payDirect && (
    <AfterCard p={p} padding={mobile ? 'medium' : 'large'} onGood={() => (record(p, { by: 'you', title: 'Said it’s still working' }, (s) => ({ ...s, stillGood: true })), say('Good to hear. Your agent keeps the warranty date for you.'))} onBack={() => setDialog('back')} />
  );

  const actionRows: ActionRow[] = [
    ...(p.pro && !p.outside ? [{ label: `Message ${p.pro.name}`, icon: 'chat' as IconName, onClick: messageMain }] : []),
    ...(p.quoteRef ? [{ label: `See Quote ${p.quoteRef}`, icon: 'quote' as IconName, onClick: seeQuote }] : []),
    ...(p.visit && p.phase < 4 ? [{ label: 'Reschedule the Visit', icon: 'calendar' as IconName, onClick: () => setDialog('reschedule') }] : []),
    // Nobody else says so while you pay them yourself: not on HouseCue, or joined with nothing on hold
    ...(underWay(p) && p.payDirect ? [{ label: 'Mark the Work Done', icon: 'check' as IconName, onClick: markDone }] : []),
    ...(p.outside && !p.closed && p.mine.network !== 'checking' ? [{ label: p.mine.network ? 'Send the Invite Again' : 'Invite Them to HouseCue', icon: 'share' as IconName, onClick: () => setDialog('invite') }] : []),
    ...(underWay(p) && p.pro && !p.selfRun ? [{ label: p.outside ? 'Set Deadline and Limit' : 'Set Goals', icon: 'flag' as IconName, onClick: () => setDialog('goals') }] : []),
    ...(p.scope.length && (p.phase >= 3 || p.outside) && !p.mine.doneDirect ? [{ label: 'Check the Work', icon: 'checklist' as IconName, onClick: () => goTab('work') }] : []),
    { label: 'Add Photos or Files', icon: 'document' as IconName, onClick: () => goTab('documents') },
    ...(!p.closed ? [{ label: 'Edit Project', icon: 'edit' as IconName, onClick: () => setDialog('edit') }] : []),
    ...(myReview ? [{ label: 'See or Edit Your Review', icon: 'star' as IconName, onClick: () => setDialog('rate') }] : []),
    ...(p.stage === 'done' && p.pro && !p.outside && !p.joined ? [{ label: 'Book Again', icon: 'service' as IconName, onClick: () => setDialog('again') }] : []),
    // To do it yourself: a project always has a pro
    ...(canBecomeTask(p) ? [{ label: 'Convert to Task…', icon: 'checklist' as IconName, onClick: () => setDialog('convert') }] : []),
    ...(!p.closed && p.phase === 2 ? [{ label: p.added ? 'Cancel the Project' : 'Cancel the Visit', icon: 'delete' as IconName, onClick: () => setDialog('cancel'), danger: true }] : []),
  ];
  const actionsCard = <ActionsCard main={mobile ? undefined : next.main} rows={actionRows.filter((r) => r.label !== next.second?.label && !(next.main?.label === 'Message the Pro' && r.icon === 'chat') && !(next.main?.label === 'Check the Work' && r.label === 'Check the Work'))} />;

  const overview = mobile ? (
    <div className="hc-proj-stack">
      {agentCard}
      {afterCard}
      {detailsCard}
      {vendorCard}
      {workSummary}
      {moneySummary}
      {notesCard}
      {/* The phone has them last (the main one is the bottom button): Reschedule, Edit, Cancel the Visit */}
      {actionsCard}
    </div>
  ) : (
    <div className="hc-proj-overview">
      <div className="hc-proj-stack">
        {agentCard}
        {afterCard}
        {detailsCard}
        {vendorCard}
        {workSummary}
        {moneySummary}
        {notesCard}
      </div>
      <div className="hc-proj-side">{actionsCard}</div>
    </div>
  );

  /* ---- Work ---- */
  const verify = (s: ScopeItem) =>
    set((st) => {
      const f = { ...(st.flags ?? {}) };
      delete f[s.id];
      return withUpdate({ ...st, verified: [...new Set([...(st.verified ?? []), s.id])], flags: f }, { by: 'you', title: `Verified: ${s.text}` });
    });
  const unverify = (s: ScopeItem) => record(p, { by: 'you', title: `Took back verifying: ${s.text}` }, (st) => ({ ...st, verified: (st.verified ?? []).filter((x) => x !== s.id) }));
  const clearFlag = (s: ScopeItem) =>
    set((st) => {
      const f = { ...(st.flags ?? {}) };
      delete f[s.id];
      return withUpdate({ ...st, flags: f }, { by: 'you', title: `Cleared the flag: ${s.text}` });
    });
  const untried = rightChecks(p).filter((c) => !p.mine.right?.includes(c.text)).length;
  const canCheck = p.stage === 'sign-off' || p.stage === 'in-progress';
  const changes = p.changeOrders.map((c) => <ChangeCard key={c.label} p={p} c={c} padding={mobile ? 'medium' : 'large'} onAnswer={(a) => answerTheChange(c.label, a)} onAsk={() => speak('change', c.label)} onFeedback={tellAgent} />);
  const workTab = (
    <div className="hc-proj-stack">
      {p.stage === 'disputed' && (
        <FixCard p={p} padding={mobile ? 'medium' : 'large'} onFixed={isFixed} onCheckIn={() => speak('checkin')} onSupport={() => (record(p, { by: 'you', title: 'Asked HouseCue support to step in' }, (s) => ({ ...s, support: true })), say('HouseCue support has your notes and photos. They’ll be in touch today.'))} />
      )}
      {/* One waiting on you comes before the checklist */}
      {change && changes}
      {p.outside || p.mine.doneDirect ? (
        <TrackingWork p={p} padding={mobile ? 'medium' : 'large'} mark={(s, ok) => <ScopeMark s={s} verified={ok} flagged={false} large />} />
      ) : p.scope.length > 0 ? (
        <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-check">
          <div className="hc-proj-card-head">
            <ExplainedTitle k="project-checklist">
              <h2 id="hc-proj-check" className="hc-large-bold">
                Work Checklist
              </h2>
            </ExplainedTitle>
            <span className="hc-small hc-muted">From {p.pro ? `${p.pro.name}’s` : 'the'} quote</span>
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
                    {s.proDone && canCheck && !ok && !flag && !p.selfRun && <AgentCheck p={p} s={s} onAskPhoto={() => speak('photo', s.id)} />}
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
          <p className="hc-medium hc-muted">There’s no checklist for this one.</p>
        </Card>
      )}
      {p.pro && p.phase >= 0 && <RightCard p={p} padding={mobile ? 'medium' : 'large'} />}
      {!change && changes}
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
                {p.pro?.name} · {p.outside ? 'Set by you' : p.visit.status === 'Booked' ? 'They’ll text when they’re on the way' : p.visit.status}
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
      {p.pro && p.phase >= 0 && <PriceCard p={p} padding={mobile ? 'medium' : 'large'} onLimit={() => setDialog('goals')} onFeedback={tellAgent} />}
      <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-pay">
        {p.payDirect ? (
          <h2 id="hc-proj-pay" className="hc-large-bold">
            Payment
          </h2>
        ) : (
          <ExplainedTitle k="project-money">
            <h2 id="hc-proj-pay" className="hc-large-bold">
              Where Your Money Is
            </h2>
          </ExplainedTitle>
        )}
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
          <p className="hc-medium hc-muted">{noMoney}</p>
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
          <p className="hc-medium hc-muted">{p.outside ? 'No photos yet. Add your own here, or on Work for your agent to look at.' : 'No photos yet. The pro adds photos as they work.'}</p>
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
          <p className="hc-medium hc-muted">{p.outside ? 'Keep their invoice, receipt and warranty here.' : 'Quotes, the invoice, the receipt and the warranty land here.'}</p>
        )}
        <AttachmentsEditor label="Your files and links" value={p.mine.attachments ?? []} onChange={(v) => set((s) => ({ ...s, attachments: v }))} />
      </Card>
    </div>
  );

  /* ---- Conversations ---- */
  const convos = convosForProject(p.ref, p.quoteRef ? undefined : p.ref, fresh);
  const convoTab = (
    <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-convos">
      <div className="hc-proj-card-head">
        <h2 id="hc-proj-convos" className="hc-large-bold">
          Conversations
        </h2>
        {canWrite(p) && p.pro && (
          <Button variant="secondary" size="small" leadingIcon="chat" onClick={messageMain}>
            Message {p.pro.name}
          </Button>
        )}
      </div>
      <ConversationsList convos={convos} empty={p.pro ? `No messages yet. Message ${p.pro.name} about the visit or the work.` : 'No messages yet.'} />
    </Card>
  );

  /* ---- Plan ---- */
  const pad = mobile ? 'medium' : 'large';
  const planTab = (
    <div className="hc-proj-stack">
      <PlanCard p={p} padding={pad} late={<LateNote p={p} onYes={takeLater} onOther={() => setDialog('reschedule')} />} onGoals={() => setDialog('goals')} />
      {p.phase === 2 && <ReadyCard p={p} padding={pad} onAccess={() => setDialog('access')} />}
      {!p.closed && (p.outside ? <TrackingQuestions p={p} padding={pad} onSay={say} /> : <ProjectAsk p={p} padding={pad} onSay={say} />)}
      <AgreedAnswers p={p} padding={pad} />
    </div>
  );

  /* ---- Updates (was History): everything said and done ---- */
  const updatesTab = (
    <div className="hc-proj-stack">
      {p.outside && !p.closed && <OwnUpdate p={p} padding={pad} />}
      <UpdatesTab p={p} padding={pad} message={canWrite(p) ? { label: `Message ${p.pro!.name}`, onClick: messageMain } : undefined} />
    </div>
  );
  const readyLeft = p.phase === 2 && p.pro ? readyFor(p).filter((r) => !p.mine.ready?.includes(r.id)).length : 0;

  const tabs: PageTab[] = [
    { id: 'overview', label: 'Overview', content: overview },
    ...(p.pro && p.phase >= 0 ? [{ id: 'plan', label: 'Plan', count: readyLeft || undefined, content: planTab }] : []),
    { id: 'work', label: 'Work', count: p.scope.length && !p.mine.doneDirect ? `${verifiedCount}/${p.scope.length}` : undefined, content: workTab },
    { id: 'payments', label: 'Payments', content: paymentsTab },
    { id: 'updates', label: 'Updates', content: updatesTab },
    ...(!p.outside || convos.length ? [{ id: 'conversations', label: 'Conversations', count: convos.length || undefined, content: convoTab }] : []),
    { id: 'documents', label: 'Documents', count: p.files.length + p.photos.length || undefined, content: docsTab },
  ];
  const tabsEl = <PageTabs tabs={tabs} label="Project sections" />;

  /* ---- Pop-ups ---- */
  const close = () => (setDialog(null), setFlagging(null), setSaying(null));
  const dialogEl = (() => {
    switch (dialog) {
      case 'say':
        return saying && <SayDialog p={p} say={saying} onSend={(words) => (close(), sent(saying, words), saying.kind === 'back' && set((s) => ({ ...s, cameBack: saying.on })))} onCancel={close} />;
      case 'goals':
        return <GoalsDialog p={p} onDone={(m) => (close(), say(m))} onCancel={close} />;
      case 'access':
        return <AccessDialog p={p} onDone={(m) => (close(), say(m))} onCancel={close} />;
      case 'invite':
        return <InviteDialog p={p} onDone={(m) => (close(), say(m))} onCancel={close} />;
      case 'vendor':
        return <VendorDialog p={p} onDone={(m) => (close(), say(m))} onCancel={close} />;
      case 'protect':
        return <ProtectDialog p={p} onDone={(m) => (close(), say(m))} onCancel={close} />;
      case 'agent-feedback':
        return <AgentFeedbackDialog p={p} on={feedbackOn} onDone={(m) => (close(), say(m))} onCancel={close} />;
      // It came back after sign-off: say what, then see the message to the pro
      case 'back':
        return (
          <FormDialog
            title="What Came Back?"
            description={p.warranty ? `You’re covered until ${p.warranty.until}. Next you’ll see the message to ${p.pro?.name}.` : `Next you’ll see the message to ${p.pro?.name}.`}
            fields={[{ key: 'note', label: 'What’s happening', field: { kind: 'text', placeholder: 'e.g. It’s dripping again' } }]}
            values={{ note: '' }}
            submitLabel="Continue"
            onSave={(v) => (setSaying(draftSay(p, 'back', v.note.replace(/([^.!?])$/, '$1.'))), setDialog('say'))}
            onCancel={close}
          />
        );
      case 'edit':
        return (
          <EditProjectDialog
            id={p.id}
            fresh={fresh}
            start={{ title: p.title, category: p.category, priority: p.priority, needBy: p.needBy ?? '', room: p.room === '—' ? '' : p.room, links: linksShown(p), description: p.description, homeTimes: (edit?.homeTimes !== undefined ? edit.homeTimes : getOwnerJob(p.id)?.homeTimes) ?? undefined, extras: edit?.extras ?? p.extras ?? '' }}
            price={p.added ? { value: p.price ? String(p.price) : '', onChange: (n) => updateOwnerJob(p.id, { price: n }) } : undefined}
            onDone={(m) => {
              close();
              // Its vendor hears about a new deadline
              const needBy = getProjectEdit(p.id)?.needBy ?? '';
              say([m, needBy !== (p.needBy ?? '') && toldText(tellVendors(p, [deadlineLine(needBy)]))].filter(Boolean).join(' '));
            }}
            onCancel={close}
          />
        );
      case 'deadline':
        return <DeadlineDialog p={p} onDone={(m) => (close(), say(m))} onCancel={close} />;
      case 'cancel':
        return (
          <FormDialog
            title={p.added ? 'Cancel the project?' : 'Cancel the visit?'}
            description={p.outside || (p.added && !p.visit) ? `Let ${p.pro?.name ?? 'your vendor'} know yourself if you’ve agreed a time.` : `${p.pro?.name ?? 'The pro'} is told and the hold on your card is released. Free up to 24 hours before.${p.quoteRef ? ' You can then pick another vendor from the quote.' : ''}`}
            fields={[]}
            values={{}}
            submitLabel={p.added ? 'Cancel the Project' : 'Cancel the Visit'}
            submitVariant="destructive"
            cancelLabel="Keep It"
            onSave={() => (set((s) => withLog(withUpdate({ ...s, cancelled: true, late: undefined }, { by: 'you', title: p.added ? 'Cancelled the project' : 'Cancelled the visit' }), p.added ? 'You cancelled the project' : `You cancelled ${p.pro?.name ?? 'the pro'}’s visit`)), close(), say(p.money.held ? 'Cancelled. The hold on your card is released.' : 'Cancelled.'))}
            onCancel={close}
          />
        );
      case 'convert':
        return <ConvertProjectDialog p={p} fresh={fresh} onDone={(ref) => (close(), say(`Converted to task ${ref}.`), window.scrollTo(0, 0))} onCancel={close} />;
      case 'reschedule':
        return (
          <FormDialog
            title={p.visit ? 'Reschedule the visit' : 'Set the visit time'}
            fields={[{ key: 'slot', label: 'New time', field: { kind: 'select', options: ['Fri, Nov 21, 8–10 AM', 'Fri, Nov 21, 1–3 PM', 'Mon, Nov 24, 9–11 AM'] } }]}
            values={{ slot: 'Fri, Nov 21, 8–10 AM' }}
            submitLabel={p.outside || !p.visit ? 'Save the Time' : 'Ask for This Time'}
            onSave={(v) => (moveVisit(v.slot, p.visit ? 'Asked for a new time' : 'Set the visit time'), close(), say(p.outside || !p.visit ? `Visit set for ${v.slot}.` : `Asked ${p.pro?.name ?? 'the pro'} for ${v.slot}.`))}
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
              onSave={(v) => (record(p, { by: 'you', title: `Flagged: ${flagging.text}`, words: v.note }, (s) => ({ ...s, flags: { ...(s.flags ?? {}), [flagging.id]: v.note }, verified: (s.verified ?? []).filter((x) => x !== flagging.id) })), canWrite(p) && tellVendors(p, [`Flagged “${flagging.text}”: ${v.note}`]), close(), say('Flagged. The pro sees your note.'))}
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
            onSave={() => (record(p, { by: 'you', title: `Signed off and paid ${money(total)}` }, (s) => ({ ...s, signedOff: true })), close(), say(`Signed off. ${money(Math.round(total * 0.9))} goes to ${p.pro?.name ?? 'the pro'} now.`), p.pro && setDialog('rate'))}
            onCancel={close}
          >
            <ul className="hc-proj-dialog-list">
              <li className="hc-medium">
                <Icon name="dollar-sign" size={20} /> {money(Math.round(total * 0.9))} is paid to the pro now; {money(total - Math.round(total * 0.9))} in 30 days, in case something comes back.
              </li>
              <li className="hc-medium">
                <Icon name="shield" size={20} /> {chosen?.warranty ?? 'The warranty'} starts today.
              </li>
              {!p.selfRun && untried > 0 && (
                <li className="hc-medium">
                  <Icon name="agent" size={20} /> Your agent says: you haven’t tried {untried === 1 ? 'one' : untried} of the {rightChecks(p).length} checks for a job done right. They take a minute, and it’s easier to fix now.
                </li>
              )}
            </ul>
          </FormDialog>
        );
      case 'problem':
        return (
          <FormDialog
            title="Something’s wrong?"
            description="Payment is frozen and the pro has 2 days to come back and fix it. If they don’t, HouseCue support steps in."
            fields={[
              { key: 'note', label: 'What’s wrong', field: { kind: 'text', placeholder: 'e.g. Still drips under the sink' } },
              {
                key: 'wants',
                label: 'What would put it right',
                missingText: 'Pick one.',
                field: {
                  kind: 'custom',
                  render: (value, onChange, _v, error) => (
                    <div className="hc-feedback">
                      <p className="hc-medium-semibold">
                        What would put it right?
                        <RequiredMark />
                      </p>
                      <ChipGroup role="radiogroup" aria-label="What would put it right">
                        {WANTS.map((w) => (
                          <Chip key={w} size="small" role="radio" aria-checked={value === w} selected={value === w} onClick={() => onChange(w)}>
                            {w}
                          </Chip>
                        ))}
                      </ChipGroup>
                      {error && (
                        <p className="hc-small hc-qa-error" role="alert">
                          {error}
                        </p>
                      )}
                    </div>
                  ),
                },
              },
            ]}
            values={{ note: Object.values(flags).join('. '), wants: p.mine.wants ?? WANTS[0] }}
            submitLabel="Freeze Payment and Tell the Pro"
            submitVariant="destructive"
            onSave={(v) => (record(p, { by: 'you', title: 'Reported a problem', detail: `${v.wants}. Payment is frozen.`, words: v.note }, (s) => ({ ...s, problem: v.note, wants: v.wants, fixed: false, support: undefined, checkin: undefined })), canWrite(p) && tellVendors(p, [`Something’s wrong: ${v.note}. They’d like: ${v.wants.toLowerCase()}. Payment is frozen until it’s sorted out.`]), goTab('work'), close(), say('Payment frozen. The pro has been asked to come back.'))}
            onCancel={close}
          />
        );
      case 'rate':
        return (
          <ReviewDialog
            title={myReview ? `Your review of ${p.pro?.name}` : `How did ${p.pro?.name ?? 'the pro'} do?`}
            description={`${p.title} · ${p.ref}`}
            initial={myReview && draftOf(myReview)}
            facts={{ quote: !!p.quoteRef }}
            onlyYou={myReview ? myReview.private : p.payDirect}
            submitLabel={myReview ? 'Save' : undefined}
            cancelLabel={myReview ? 'Cancel' : undefined}
            onSave={(d) => {
              saveReview({ id: projectReviewId(p.id), pro: p.pro?.name ?? '', job: p.title, left: 'Nov 18, 2026', quote: !!p.quoteRef, isNew: true, private: (myReview ? myReview.private : p.payDirect) || undefined, ...d }, fresh);
              close();
              say(p.payDirect ? 'Saved. Only you see this rating.' : myReview ? 'Your review is updated.' : 'Thanks. Your review is in My Reviews, and your answers count on their profile.');
            }}
            onCancel={close}
          />
        );
      // A pro you know, booked again without asking for quotes: a new project with no quote behind it
      case 'again':
        return (
          p.pro && (
            <FormDialog
              title={`Book ${p.pro.name} again`}
              description="No quotes needed: you know them already. If you’d like other prices too, request quotes instead."
              fields={[{ key: 'slot', label: 'Visit Time', field: { kind: 'select', options: ['Mon, Nov 24, 9–11 AM', 'Tue, Nov 25, 1–3 PM', 'Wed, Nov 26, 8–10 AM'] } }]}
              values={{ slot: 'Mon, Nov 24, 9–11 AM' }}
              submitLabel={`Book and Hold ${money(p.price ?? total)}`}
              onSave={(v) => {
                const j = saveBookedJob({ title: p.title, item: '', proId: '', proName: p.pro!.name, visit: v.slot, direct: true, price: p.price });
                close();
                navigate(`${projectPath(j.id, from)}&booked=1`);
              }}
              onCancel={close}
            >
              <div>
                <DetailRow label="Price Last Time" value={money(p.price ?? total)} />
                <DetailRow label="Held On" value="Visa ending 4242, not charged until you sign off" />
              </div>
            </FormDialog>
          )
        );
      default:
        return null;
    }
  })();

  // The Projects list's order, only the ones with a project page: not the emergency. Not when it
  // was opened from a task: that's one project, not the list
  const { persona } = useTenantInvite();
  const samples = tenantJobList(persona);
  const listed = useAllProjects().filter((j) => findProjectBase(j.id, samples));
  const switcher = params.get('from') !== 'plan' && (
    <RecordSteps
      noun="project"
      current={p.id}
      records={listed.map((j) => ({ id: j.id, name: j.title }))}
      onGo={(id) => {
        const tab = params.get('tab');
        navigate(switchTo(params, 'project', { job: id, ...(tab && { tab }) }), { replace: true });
        window.scrollTo(0, 0);
      }}
    />
  );

  if (mobile) {
    return (
      <MobileShell className="hc-proj-host" header={{ title: 'Project', action: pencil || undefined }} bottom={bottomMain ? <BottomActions primaryLabel={bottomMain.label} onPrimary={bottomMain.onClick} /> : undefined}>
        <h1 className="hc-h3">{p.title}</h1>
        <div className="hc-proj-row">
          {pill}
          <span className="hc-small hc-muted">{p.ref}</span>
          {switcher}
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
          {switcher}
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
