import { Fragment, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { RequiredMark } from '../../../components/Input/Input';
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
import { ActionsColumn, PhoneActions, type ActionRow, type Rail } from './_actions-rail';
import { PageTabs, type PageTab } from './_page-tabs';
import { StickyTitle } from './_sticky-title';
import { AccessDialog, AfterCard, AgentUpdate, GoalsDialog, PlanCard, ProjectAsk, ReadyCard, SayDialog, ActivityTab } from './_project-agent';
import { EditProjectDialog } from './_project-dialog';
import { getProjectEdit, saveProjectEdit, useProjectEdits } from './_project-edits';
import { DeadlineDialog, deadlineLine, shortDay, tellVendors, toldText } from './_request-changes';
import { RecordSteps } from './_record-steps';
import { tenantJobList } from './_tenant-jobs';
import { useAllProjects } from './_tenant-jobs-list';
import { findProjectBase, PHASES, phaseLabel, projectMoney as money, setProjectState, type Project, type ScopeItem } from './_project-data';
import {
  AboutCard,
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
  type Next,
  type NextButton,
} from './_project-parts';
import { withLog, withUpdate, type ProFeedback } from './_project-state';
import { isQuiet } from './_quiet';
import { QuietList } from './_quiet-ui';
import {
  allVerified as checkedAll,
  arrive,
  canSplit,
  canWrite,
  comeBack,
  coverEnded,
  draftSay,
  effectOf,
  finish,
  itemDone,
  onTheWay,
  openAsks,
  proposeSplit,
  quietables,
  quietNeed,
  readyFor,
  rightChecks,
  record,
  sampleChange,
  sampleLater,
  sectionNow,
  sendSay,
  splitAsk,
  suggestChange,
  underWay,
  waitingChange,
  watchOn,
  type Say,
} from './_project-watch';
import { InviteDialog, joinedNext, OwnUpdate, ProtectDialog, TrackingCard, TrackingQuestions, TrackingWork, VendorDialog } from './_project-outside';
import { ExtraAsksCard, ExtraWorkDialog, FeedbackSoFar, ProFeedbackDialog } from './_project-feedback';
import { CardDialog, EarlyDialog, earlyMost, LoggedCard, LogPaymentDialog, SectionDialog, SectionPill, SplitCard, TipDialog } from './_project-pay';
import { suggestSections } from './_sections';
import { ScheduleCard, VisitDialog } from './_project-schedule';
import { agree, askTime, askVisits, endVisit, startVisit } from './_visit-actions';
import { askedOf, canVisit, dayOf, daysAfter, nextVisit, toCome, visitAskId, visitCount, visitsOf, whenLabel } from './_visits';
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
 * charges; then sign off), Payments (the price so far, where your money is, the invoice), Activity (everything done,
 * word for word), Conversations and Documents (photos before, during and after; the quote, invoice, receipt, warranty).
 * Your agent watches it (_project-watch.ts, its cards in _project-agent.tsx and _project-work.tsx) and leads Overview with
 * its update. The pro moves the work along from their job page (vendor/_pro-live-work.tsx), or the helper menu does. A project booked directly (Book Again, a service plan) has no quote. If the vendor
 * falls through, Pick Another Vendor reopens the quote. A project always has a pro: to do the work yourself, Convert to Task
 * (_convert-project.tsx) cancels the visit and closes it. Opened from a property (from=property) it stays in that property.
 * Review change (sections, payments and feedback): the work can be split into sections, each checked and paid on its own
 * (_sections.ts, _project-pay.tsx); feedback to the pro and extra work you ask for are in _project-feedback.tsx. Actions are
 * under This Project, Payment and Your Pro.
 * Review change (Tracking Only): with a vendor who isn't on HouseCue, Overview leads with what it doesn't do and inviting them
 * (_project-outside.tsx), the stepper and Conversations are left out, and the work is yours to check with your own photos.
 */

/* ---------------- The page ---------------- */

const WANTS = ['Come Back and Fix It', 'Money Back for That Part', 'Someone Else to Finish It'];

type Dialog = null | 'edit' | 'deadline' | 'flag' | 'signoff' | 'problem' | 'rate' | 'cancel' | 'reschedule' | 'visit' | 'again' | 'say' | 'goals' | 'access' | 'back' | 'agent-feedback' | 'convert' | 'invite' | 'vendor' | 'protect' | 'section' | 'early' | 'tip' | 'card' | 'log-payment' | 'pro-feedback' | 'extra-work';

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
  // What signing off pays: less any section you've paid already
  const due = p.money.due;
  const signOff = due ? `Sign Off and Pay ${money(due)}` : 'Sign Off';
  const section = sectionNow(p);
  const split = splitAsk(p);
  const early = earlyMost(p);
  const [editingFeedback, setEditingFeedback] = useState<ProFeedback | undefined>();
  const [problemNote, setProblemNote] = useState('');
  const change = waitingChange(p);
  // Your agent writes to the pro: you see the message first, unless you told it to go ahead
  // It goes in the chat, which opens so you see it there
  const sent = (s: Say, words?: string) => (sendSay(p, s, words), messageMain(), say(`${s.title}. It’s in Activity, word for word.`));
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
  // The schedule (_visits.ts): the visit that's next, and one they asked for that's waiting on you
  const visit = nextVisit(p);
  const visitAsk = askedOf(p, 'you')[0];
  /** The one the form is on: the ask when it's what's next, else the next visit */
  const [moving, setMoving] = useState<'next' | 'ask'>('next');
  const pickTime = (which: 'next' | 'ask') => (setMoving(which), setDialog('reschedule'));
  const yesToVisit = () => say(agree(p, visitAsk!, 'you'));
  const answerTheChange = (label: string, answer: 'Approved' | 'Declined') => {
    if (canWrite(p)) tellVendors(p, [`${answer} the change: ${label}.`]);
    record(p, { by: 'you', title: `${answer} the change: ${label}` }, (s) => ({ ...s, changes: { ...(s.changes ?? {}), [label]: answer } }));
    say(answer === 'Approved' ? 'Approved. The pro can carry on.' : 'Declined. The pro finishes the work you agreed.');
  };
  const isFixed = () => (record(p, { by: 'you', title: 'Said it’s fixed', detail: 'Ready to check again' }, (s) => ({ ...s, fixed: true, saysFixed: undefined, flags: {}, verified: (s.verified ?? []).filter((id) => p.sections.some((x) => x.state === 'paid' && x.items.includes(id))), checkin: undefined })), goTab('work'), say(p.phase < 4 ? 'Good. They can carry on. Check the work so far again.' : 'Good. Check the work again, then sign off.'));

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
    ...(booked && !p.mine.late && !p.mine.work?.way ? [{ label: 'Pro Runs Late', onClick: () => (askTime(p, visitsOf(p).find((v) => v.id === 'first'), 'pro', sampleLater(p), 'An earlier job is taking longer than we planned.'), say(`${p.pro!.name} asked to come later.`)) }] : []),
    ...(canWrite(p) && canVisit(p) && !p.closed && p.stage !== 'disputed' && !!visit && !visitAsk ? [{ label: 'Pro Asks for Another Visit', onClick: () => (askVisits(p, 'pro', [{ what: 'Finish and Test', when: whenLabel(daysAfter(Math.max(...visitsOf(p).map((v) => v.day ?? 0), dayOf('today')!), 1), 8, 10), section: p.sections[p.sections.length - 1]?.id }]), say(`${p.pro!.name} asked for another visit.`)) }] : []),
    ...(p.stage === 'in-progress' && visit?.status === 'On Site' && toCome(p).length > 1 ? [{ label: 'Pro Finishes for the Day', onClick: () => (endVisit(p, visit), say(`${p.pro!.name} has left for today.`)) }] : []),
    ...(p.stage === 'in-progress' && visit?.status === 'Booked' ? [{ label: 'Pro Comes Back', onClick: () => (startVisit(p, visit), say(`${p.pro!.name} is back.`)) }] : []),
    ...(p.stage === 'in-progress' && toDo ? [{ label: 'Pro Finishes an Item', onClick: () => (itemDone(p, toDo, true), say(`Done: ${toDo.text}.`)) }] : []),
    ...(p.stage === 'in-progress' && !change && !p.mine.extra ? [{ label: 'Pro Asks for More', onClick: () => (suggestChange(p, sampleChange(p)), say(`${p.pro!.name} asked to add something.`)) }] : []),
    ...(canSplit(p) && !split && !p.sections.length ? [{ label: 'Pro Splits the Payment', onClick: () => (proposeSplit(p, suggestSections(p.scope, p.scope.length > 4 ? 3 : 2)), say(`${p.pro!.name} asked to split the payment.`)) }] : []),
    // Not while a charge is waiting on you: nothing's left open when you sign off
    ...(p.stage === 'in-progress' && !change && !openAsks(p).length ? [{ label: 'Pro Finishes the Work', onClick: () => (finish(p), say(`${p.pro!.name} says it’s done.`)) }] : []),
    ...(p.stage === 'disputed' && !p.mine.saysFixed ? [{ label: 'Pro Comes Back', onClick: () => (comeBack(p), say(`${p.pro!.name} came back to fix it.`)) }] : []),
  ]);
  const messageMain = () => p.pro && messagePro(p, p.pro.name, p.pro.trade);
  // A vendor not on HouseCue is phoned or emailed; the rest have a chat
  const canReach = !p.outside || !!(p.pro?.phone || p.pro?.email);
  const reach = [
    ...(p.outside && p.pro?.phone ? [{ label: 'Call the Vendor', icon: 'phone' as IconName, onClick: () => (window.location.href = `tel:${p.pro!.phone}`) }] : []),
    ...(p.outside && p.pro?.email ? [{ label: 'Email the Vendor', icon: 'email' as IconName, onClick: () => (window.location.href = `mailto:${p.pro!.email}`) }] : []),
    ...(p.pro && !p.outside ? [{ label: 'Message the Pro', icon: 'chat' as IconName, onClick: () => messageMain() }] : []),
  ];
  const contact: NextButton | undefined = reach[0];
  const from = params.get('from') === 'property' ? 'property' : params.get('from') === 'home' ? 'home' : 'jobs';
  const seeQuote = () => navigate(switchTo(params, 'quote'));
  /** The vendor fell through: their booking comes off and the quote is open again, with the other quotes still in it */
  const pickAnother = () => {
    const name = p.pro?.name;
    const left = p.quotes.some((q) => q.price && q.pro !== name && (q.status === 'not-chosen' || q.status === 'in'));
    set((s) =>
      withLog(
        { ...s, requote: true, asks: undefined, proFeedback: undefined, card: undefined, chosen: undefined, booked: undefined, cancelled: false, work: undefined, plan: undefined, late: undefined, asked: undefined, visits: undefined, visitsDone: undefined, visitHere: undefined, extra: undefined, pushed: undefined, changes: undefined, proof: undefined, checkin: undefined, movedFrom: undefined, verified: undefined, flags: undefined, right: undefined, declinedQuotes: [...(s.declinedQuotes ?? []), ...(name ? [name] : [])], invited: left ? s.invited : [...(s.invited ?? []), ...bestVendors(false, requestKinds(p), p.priorities, [...p.quotes.map((q) => q.pro), ...(name ? [name] : [])], 1).map((x) => ({ name: x.name, by: 'agent' as const }))] },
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
  // Something they asked you, before or during the work
  const askedNow: Next = change
    ? {
        ask: `change:${change.label}:${change.amount}`,
        icon: 'dollar-sign',
        tone: 'action',
        title: change.amount ? (change.yours ? `${change.label}: ${money(change.amount)} more` : `${p.pro?.name} wants to add ${money(change.amount)}`) : `${p.pro?.name} can add this at no charge`,
        body: change.yours ? <>You asked for this, and {p.pro?.name} gave a price. {change.why} It isn’t added until you approve it.</> : <>{change.label}. {change.why} Nothing extra starts until you answer.</>,
        main: { label: 'Review Change', tab: 'work', onClick: () => goTab('work') },
        second: { label: 'Message the Pro', onClick: messageMain },
      }
    : {
        ask: watchOn(p)?.needs.find((n) => n.id.startsWith('split:'))?.id ?? watchOn(p)?.quiet.find((n) => n.id.startsWith('split:'))?.id,
        icon: 'dollar-sign',
        tone: 'action',
        title: split?.length ? `${p.pro?.name} would like to be paid in ${split.length} parts` : `${p.pro?.name} would like one payment at the end`,
        body: split?.length ? <>You’d check each part before it’s paid. The price stays the same.</> : <>You’d check it all, then pay when you sign off.</>,
        main: { label: 'See the Split', tab: 'payments', onClick: () => goTab('payments') },
      };
  const next: Next = (() => {
    // A visit they'd like, or a new time for one that's after the first
    if (visitAsk && visitAsk.id !== 'first')
      return {
        ask: visitAskId(visitAsk),
        icon: 'schedule',
        tone: 'action',
        title: visitAsk.isNew ? `${p.pro?.name} would like ${visitAsk.fix ? 'to come back' : 'another visit'} ${visitAsk.ask!.when}` : `${p.pro?.name} asked to move a visit to ${visitAsk.ask!.when}`,
        body: <>{visitAsk.what}.{visitAsk.ask!.why ? ` “${visitAsk.ask!.why}”` : ''} {visitAsk.fix ? 'There’s no charge to put it right.' : effectOf(p, visitAsk.ask!.when, visitAsk.id)}</>,
        main: { label: 'That Works', onClick: yesToVisit },
        second: { label: 'Pick Another Time', onClick: () => pickTime('ask') },
      };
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
            main: { label: 'Set the Visit Time', onClick: () => pickTime('next') },
            second: contact,
          };
        if (p.mine.late)
          return {
            ask: `late:${p.mine.late.when}`,
            icon: 'schedule',
            tone: 'action',
            title: `${p.pro?.name} asked to come ${p.mine.late.when} instead`,
            body: <>“{p.mine.late.why}” {effectOf(p, p.mine.late.when)}</>,
            main: { label: 'That Works', onClick: yesToVisit },
            second: { label: 'Pick Another Time', onClick: () => pickTime('ask') },
          };
        if (change || split) return askedNow;
        if (p.mine.work?.way) return { icon: 'service', tone: 'wait', title: `${p.pro?.name} is on the way`, body: <>{p.mine.access ? `They have how to get in: ${p.mine.access.how.toLowerCase()}.` : 'Say how they get in, if you won’t be home.'}</>, main: { label: 'Message the Pro', onClick: messageMain }, second: p.mine.access ? undefined : { label: 'Say How They Get In', icon: 'home', onClick: () => setDialog('access') } };
        return {
          icon: 'calendar',
          tone: 'wait',
          title: p.mine.asked ? `You asked ${p.pro?.name} to come ${p.mine.asked.when} instead` : p.visit ? `Visit booked: ${p.visit.when}` : 'Visit booked',
          body: p.mine.asked ? <>The visit stays at {p.visit?.when} until they say yes.</> : <>{toCome(p).length > 1 ? `It’s the first of ${toCome(p).length} visits. ` : ''}{p.pro?.name ?? 'Your pro'} {p.outside ? 'isn’t on HouseCue. Check the work yourself before you pay them.' : 'will mark each item done with a photo.'} {p.money.held ? `${money(p.money.held)} is held on your card, not charged.` : ''}</>,
          main: contact,
          second: p.outside ? { label: 'Mark the Work Done', onClick: markDone } : p.mine.asked ? { label: 'See the Schedule', onClick: () => goTab('plan') } : { label: 'Reschedule', onClick: () => pickTime('next') },
        };
      case 'needs-access':
        return { ask: 'access', icon: 'warning', tone: 'problem', title: 'The pro couldn’t get in', body: p.mine.asked ? `You asked for ${p.mine.asked.when}. It’s booked once they say yes.` : 'Pick a new time so they can come back.', main: { label: 'Reschedule', onClick: () => pickTime('next') }, second: { label: 'Message the Pro', onClick: messageMain } };
      case 'in-progress':
        if (change || split) return askedNow;
        if (section)
          return {
            ask: `section:${section.id}:${section.state}`,
            icon: 'checklist',
            tone: 'action',
            title: section.state === 'ready' ? `You’ve checked ${section.name}. Approve it to pay.` : `${section.name} is finished. Check it.`,
            body: section.state === 'ready' ? <>{money(section.amount)} is paid from the hold on your card: 90% now, 10% in 30 days. The rest stays on hold.</> : <>Verify each of its items, or flag what isn’t right. Then approve it, and {money(section.amount)} is paid.</>,
            main: section.state === 'ready' ? { label: `Approve and Pay ${money(section.amount)}`, onClick: () => setDialog('section') } : { label: 'Check the Work', tab: 'work', onClick: () => goTab('work') },
            second: { label: 'Something’s Wrong', icon: 'warning', onClick: () => setDialog('problem') },
          };
        if (visit?.status === 'Booked')
          return {
            icon: 'calendar',
            tone: 'wait',
            title: `They’re back ${visit.when}`,
            body: <>{visit.what}. {doneCount} of {p.scope.length} items are done so far.</>,
            main: { label: 'See the Schedule', tab: 'plan', onClick: () => goTab('plan') },
            second: { label: 'Reschedule', onClick: () => pickTime('next') },
          };
        return {
          icon: 'service',
          tone: 'wait',
          title: `${p.pro?.name ?? 'The pro'} is working on it`,
          body: <>{doneCount} of {p.scope.length} items done so far. {p.sections.length ? 'You check each section when it’s finished.' : 'You’ll check each one when they finish.'}</>,
          main: { label: 'See the Work', tab: 'work', onClick: () => goTab('work') },
          second: { label: 'Message the Pro', onClick: messageMain },
        };
      case 'sign-off':
        return {
          ask: allVerified ? 'signoff' : 'check',
          icon: 'checklist',
          tone: 'action',
          title: allVerified ? (due ? 'Everything is verified. Sign off to pay.' : 'Everything is verified. Sign off to finish.') : `Check the work: ${verifiedCount} of ${p.scope.length} verified`,
          body: allVerified ? (due ? <>{money(due)} is paid from the hold on your card: 90% now, 10% in 30 days.</> : <>It’s all paid already. Signing off closes the job and starts the warranty.</>) : <>{p.scope.every((s) => s.photo) ? 'The pro marked every item done, with photos.' : 'The pro marked every item done, but not all have a photo.'} Verify each one, or flag what isn’t right. {p.money.paidToPro ? 'The rest is paid when you sign off.' : 'Nothing is paid until you sign off.'}</>,
          main: allVerified ? { label: signOff, onClick: () => setDialog('signoff') } : { label: 'Check the Work', tab: 'work', onClick: () => goTab('work') },
          second: { label: 'Something’s Wrong', icon: 'warning', onClick: () => setDialog('problem') },
        };
      case 'disputed':
        return {
          ask: p.mine.saysFixed ? 'fix-check' : 'fix',
          icon: 'warning',
          tone: 'problem',
          title: p.mine.saysFixed ? `${p.pro?.name ?? 'The pro'} says it’s fixed. Check it.` : 'Payment frozen while it’s sorted out',
          body: <>{p.mine.problem ? `You reported: “${p.mine.problem}”. ` : ''}{p.mine.saysFixed ? 'Say it’s fixed, or that it’s still wrong.' : visitsOf(p).some((v) => v.fix && v.status === 'Booked') ? `${p.pro?.name ?? 'The pro'} comes back ${visitsOf(p).find((v) => v.fix && v.status === 'Booked')!.when}.` : `${p.pro?.name ?? 'The pro'} has 2 days to come back and fix it.`} {money(p.money.held)} stays on hold.</>,
          main: { label: 'See Fix Plan', tab: 'work', onClick: () => goTab('work') },
          second: { label: 'Message the Pro', onClick: messageMain },
        };
      case 'done':
        // Something came back, and they're coming to look at it
        if (visit?.fix && visit.status === 'Booked')
          return {
            icon: 'calendar',
            tone: 'wait',
            title: `${p.pro?.name} comes back ${visit.when}`,
            body: <>{visit.what}. There’s no charge to put it right.</>,
            main: { label: 'See the Schedule', tab: 'plan', onClick: () => goTab('plan') },
            second: { label: 'Reschedule', onClick: () => pickTime('next') },
          };
        return {
          icon: 'success',
          tone: 'done',
          title: p.mine.rating ? `Done. You rated ${p.pro?.name} ${p.mine.rating} stars.` : p.mine.doneDirect ? 'Done' : 'Done and paid',
          body: p.mine.doneDirect ? <>{p.outside && p.price && p.money.logged < total ? `${money(total - p.money.logged)} of the price isn’t logged as paid yet. ` : 'You marked it done. '}Keep their invoice and warranty in Documents.</> : <>{p.warranty ? `Covered by ${p.warranty.label}, until ${p.warranty.until}.` : ''} {p.money.holdback ? `${money(p.money.holdback.amount)} goes to the pro on ${p.money.holdback.until}.` : ''}</>,
          main: p.mine.rating || !p.pro ? { label: 'See Payments', tab: 'payments', onClick: () => goTab('payments') } : { label: 'Leave a Review', onClick: () => setDialog('rate') },
          second: p.pro && !p.outside && !p.joined ? { label: 'Book Again', onClick: () => setDialog('again') } : undefined,
        };
      // Cancelled (or declined): pick another vendor from its quote, or bring it back
      default: {
        const back: NextButton = { label: p.mine.cancelled ? 'Undo Cancel' : 'Reopen', icon: 'schedule', onClick: () => set((s) => ({ ...s, declined: false, reopened: true, cancelled: false, toTask: undefined })) };
        if (p.mine.toTask) {
          // A task made for it is turned off again; one it came from stays on your list, with the pro on it
          const made = tasks.find((t) => t.id === p.mine.toTask && t.source === 'From a project');
          return {
            icon: 'tasks',
            tone: 'done',
            title: 'This is a task now, yours to do',
            body: <>{p.pro?.name ?? 'The pro'}’s visit is cancelled{p.payDirect || !p.price ? '' : ' and the hold on your card is released'}. The work is on your Tasks list.</>,
            main: { label: 'See the Task', onClick: () => navigate(`${screenPath('C12')}?task=${encodeURIComponent(p.mine.toTask!)}${from === 'property' ? '&from=property' : ''}`) },
            second: { label: 'Bring Back the Project', icon: 'schedule', onClick: () => (made && setTaskOff(fresh, made, true), back.onClick(), say(`The project is back${made ? `, and task ${made.ref} is turned off` : ''}.`)) },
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
        ['calendar', 'Visit', visit && p.stage !== 'done' ? visit.when : (p.visit?.when ?? 'Not booked'), [visitCount(p, visit), visit?.status].filter(Boolean).join(' · ') || undefined],
        ['dollar-sign', p.price || p.added ? 'Price' : 'Budget', p.price ? money(total) : p.added ? 'Not set yet' : (p.budget ?? '—'), p.price ? (p.payDirect ? (p.money.logged ? `${money(p.money.logged)} paid so far` : 'You pay them directly') : p.stage === 'done' ? 'Paid' : p.money.paidToPro ? `${money(p.money.held)} still held` : p.money.held ? 'Held, not charged' : undefined) : undefined],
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
  // Message the Pro is always in Actions, so the next step doesn't repeat it
  const inActions = (b?: NextButton) => (b && reach.some((r) => r.label === b.label) ? undefined : b);
  const nextCard = (
    <>
      {watch && <QuietList key={p.id} only="new" items={quietables(p, [...watch.needs, ...watch.quiet])} />}
      {!(next.ask && isQuiet(p.mine.quiet?.[next.ask])) && <NextCard key={next.title} next={{ ...next, main: inActions(next.main), second: inActions(next.second) }} mobile={mobile} quiet={ask && ((q) => quietNeed(p, ask, q))} />}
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
            {p.pro.phone && <Field label="Phone" value={p.pro.phone} />}
            {p.pro.email && <Field label="Email" value={p.pro.email} />}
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
          <FeedbackSoFar p={p} onEdit={p.phase >= 2 && !p.closed ? (f) => (setEditingFeedback(f), setDialog('pro-feedback')) : undefined} />
          {/* Message is in Actions, on every tab */}
          {p.quoteRef && (
            <div className="hc-proj-row">
              <Button variant="secondary" size="small" leadingIcon="quote" onClick={seeQuote}>
                See the Quote
              </Button>
            </div>
          )}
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
        <Button variant="secondary" size="small" onClick={() => goTab('work')}>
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
          <Button variant="secondary" size="small" onClick={() => goTab('payments')}>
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

  // Paying: from the hold for a pro on HouseCue, or a log of what you paid them yourself
  const afterCheck = 'After you check the work';
  const payRow = (): ActionRow[] => {
    if (!p.pro || p.phase < 2) return [];
    const row = (label: string, icon: IconName, d: Dialog, blocked?: string) => [{ label, icon, onClick: () => setDialog(d), blocked, group: 'Payment' }];
    if (p.outside) return row('Log a Payment', 'dollar-sign', 'log-payment');
    if (p.payDirect || !p.price) return [];
    if (p.stage === 'done') return p.mine.tip ? [] : row('Add a Tip', 'dollar-sign', 'tip');
    if (p.stage === 'sign-off') return allVerified ? [] : row('Pay the Pro', 'dollar-sign', 'signoff', flagCount ? `${flagCount} flagged` : undefined);
    if (p.stage === 'disputed') return row('Pay the Pro', 'dollar-sign', null, 'Frozen until it’s fixed');
    if (section) return section.state === 'ready' ? [] : row('Pay the Pro', 'dollar-sign', null, afterCheck);
    return row('Pay the Pro', 'dollar-sign', 'early', early > 0 ? undefined : afterCheck);
  };
  const reviewWhen = p.outside ? 'After the work is done' : 'After you sign off';
  const canReport = canWrite(p) && !p.payDirect && (p.stage === 'in-progress' || p.stage === 'sign-off');
  const YOURS = p.outside ? 'Your Vendor' : 'Your Pro';
  const pastRows: ActionRow[] = [
    ...reach.slice(1).map((r) => ({ ...r, group: YOURS })),
    // The other thing to do now, unless it's a row of its own below
    ...(next.second?.icon ? [next.second as ActionRow] : []),
    ...payRow(),
    ...(p.price && !p.payDirect && p.phase >= 2 && !p.closed && p.stage !== 'disputed' && p.money.held ? [{ label: 'Change the Card', icon: 'credit-card' as IconName, onClick: () => setDialog('card'), group: 'Payment' }] : []),
    ...(canWrite(p) && p.phase >= 2 && !p.closed ? [{ label: 'Give Feedback to the Pro', icon: 'review' as IconName, onClick: () => (setEditingFeedback(undefined), setDialog('pro-feedback')), group: YOURS }] : []),
    // There from the start, so you know it's coming
    ...(p.pro && p.phase >= 2 ? [{ label: myReview ? 'See or Edit Your Review' : 'Leave a Review', icon: 'star' as IconName, blocked: p.stage === 'done' ? undefined : reviewWhen, onClick: () => setDialog('rate'), group: YOURS }] : []),
    ...(canWrite(p) && (p.phase === 2 || p.stage === 'in-progress') ? [{ label: 'Ask for Extra Work', icon: 'plus' as IconName, onClick: () => setDialog('extra-work'), group: YOURS }] : []),
    ...(canReport ? [{ label: 'Something’s Wrong', icon: 'warning' as IconName, onClick: () => setDialog('problem'), group: YOURS }] : []),
    ...(p.stage === 'done' && canWrite(p) && !p.mine.cameBack ? [{ label: p.warranty && !coverEnded(p) ? 'Report a Warranty Problem' : 'Report a Problem', icon: 'warning' as IconName, onClick: () => setDialog('back'), group: YOURS }] : []),
    ...(p.stage === 'done' && p.pro && !p.outside && !p.joined ? [{ label: 'Book Again', icon: 'service' as IconName, onClick: () => setDialog('again'), group: YOURS }] : []),
    ...(p.quoteRef ? [{ label: `See Quote ${p.quoteRef}`, icon: 'quote' as IconName, onClick: seeQuote }] : []),
    ...(visit && canVisit(p) && !visit.ask && (visit.status === 'Booked' || visit.status === 'Missed') ? [{ label: visit.id === 'first' ? 'Reschedule the Visit' : 'Reschedule the Next Visit', icon: 'calendar' as IconName, onClick: () => pickTime('next') }] : []),
    ...(visit && canVisit(p) ? [{ label: p.outside ? 'Add a Visit' : 'Ask for a Visit', icon: 'plus' as IconName, onClick: () => setDialog('visit') }] : []),
    // Nobody else says so while you pay them yourself: not on HouseCue, or joined with nothing on hold
    ...(underWay(p) && p.payDirect ? [{ label: 'Mark the Work Done', icon: 'check' as IconName, onClick: markDone }] : []),
    ...(p.outside && !p.closed && p.mine.network !== 'checking' ? [{ label: p.mine.network ? 'Send the Invite Again' : 'Invite Them to HouseCue', icon: 'share' as IconName, onClick: () => setDialog('invite') }] : []),
    ...(underWay(p) && p.pro && !p.selfRun ? [{ label: p.outside ? 'Set Deadline and Limit' : 'Set Goals', icon: 'flag' as IconName, onClick: () => setDialog('goals') }] : []),
    ...(p.scope.length && (p.phase >= 3 || p.outside) && !p.mine.doneDirect ? [{ label: p.stage === 'sign-off' || section ? 'Check the Work' : 'See the Work', icon: 'checklist' as IconName, tab: 'work', onClick: () => goTab('work') }] : []),
    { label: 'Add Photos or Files', icon: 'document' as IconName, tab: 'documents', onClick: () => goTab('documents') },
    ...(!p.closed ? [{ label: 'Edit Project', icon: 'edit' as IconName, onClick: () => setDialog('edit') }] : []),
    // To do it yourself: a project always has a pro
    ...(canBecomeTask(p) ? [{ label: 'Convert to Task…', icon: 'checklist' as IconName, onClick: () => setDialog('convert') }] : []),
    ...(!p.closed && p.phase === 2 ? [{ label: p.added ? 'Cancel the Project' : 'Cancel the Visit', icon: 'delete' as IconName, onClick: () => setDialog('cancel'), danger: true }] : []),
  ];
  // The project, then payment, then the pro; the other thing to do now stays above them
  const GROUPS = ['This Project', 'Payment', YOURS];
  const actionRows = pastRows.map((r) => (r.group || r === next.second ? r : { ...r, group: 'This Project' })).sort((a, b) => GROUPS.indexOf(a.group ?? '') - GROUPS.indexOf(b.group ?? ''));
  const rail: Rail = { main: next.main, message: reach[0], rows: actionRows, tab: params.get('tab') ?? 'overview' };

  const overview = (
    <div className="hc-proj-stack">
      {agentCard}
      {afterCard}
      {detailsCard}
      {vendorCard}
      {workSummary}
      {moneySummary}
      {notesCard}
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
  // By section, when the work is split into them
  const groups = p.sections.length ? p.sections.map((x) => ({ id: x.id, section: x, items: p.scope.filter((s) => x.items.includes(s.id)) })) : [{ id: 'all', section: undefined, items: p.scope }];
  const workTab = (
    <div className="hc-proj-stack">
      {p.stage === 'disputed' && (
        <FixCard p={p} padding={mobile ? 'medium' : 'large'} onFixed={isFixed} onStillWrong={() => (record(p, { by: 'you', title: 'Said it’s still wrong', detail: 'Payment stays frozen.' }, (s) => ({ ...s, saysFixed: undefined })), tellVendors(p, ['It’s still not right. Please come back and look again.']), say('They’ve been told it’s still wrong. Payment stays frozen.'))} onCheckIn={() => speak('checkin')} onSupport={() => (record(p, { by: 'you', title: 'Asked HouseCue support to step in' }, (s) => ({ ...s, support: true })), say('HouseCue support has your notes and photos. They’ll be in touch today.'))} />
      )}
      {/* One waiting on you comes before the checklist */}
      {change && changes}
      <ExtraAsksCard p={p} padding={mobile ? 'medium' : 'large'} />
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
          {groups.map((g) => (
          <div key={g.id} className="hc-section" role={g.section ? 'group' : undefined} aria-label={g.section?.name}>
          {g.section && (
            <div className="hc-section__head">
              <h3 className="hc-medium-semibold">
                {g.section.name} · {money(g.section.amount)}
              </h3>
              <SectionPill s={g.section} />
            </div>
          )}
          <ol className="hc-proj-checklist">
            {g.items.map((s) => {
              const i = p.scope.indexOf(s);
              const paid = g.section?.state === 'paid';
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
                      {s.added ? ` · Added by ${p.pro?.name ?? 'the pro'}, no extra charge` : ''}
                      {s.extra !== undefined ? ` · Extra work you approved${s.extra ? `, ${money(s.extra)}` : ''}` : ''}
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
                  {s.proDone && canCheck && !s.verifiedOn && !paid && (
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
          {g.section && p.stage === 'in-progress' && (g.section.state === 'ready' || g.section.state === 'check') && (
            <div className="hc-proj-signoff">
              <p className="hc-medium">
                {g.section === p.sections[p.sections.length - 1] ? `The last section is paid when you sign off, once ${p.pro?.name ?? 'the pro'} says it’s all done.` : g.section.state === 'ready' ? `You’ve checked it all. Approve it, and ${money(g.section.amount)} is paid from the hold: 90% now, 10% in 30 days.` : `Verify its items, then approve it to pay ${money(g.section.amount)}. The rest stays on hold.`}
              </p>
              {g.section !== p.sections[p.sections.length - 1] && (
                <div className="hc-proj-row">
                  <Button disabled={g.section !== section || g.section.state !== 'ready'} onClick={() => setDialog('section')}>
                    Approve and Pay {money(g.section.amount)}
                  </Button>
                </div>
              )}
            </div>
          )}
          </div>
          ))}
          {p.stage === 'sign-off' && (
            <div className="hc-proj-signoff">
              <p className="hc-medium">
                {allVerified
                  ? `All ${p.scope.length} verified. ${due ? `Sign off and ${money(due)} is paid from the hold: 90% now, 10% in 30 days.` : 'It’s all paid already.'}`
                  : flagCount
                    ? `${flagCount} flagged. Tell the pro with Something’s Wrong, and they come back to fix it. Nothing is paid meanwhile.`
                    : `Verify the other ${p.scope.length - verifiedCount} to sign off, or sign off anyway if you’re happy.`}
              </p>
              <div className="hc-proj-row">
                <Button onClick={() => setDialog('signoff')} disabled={flagCount > 0}>
                  {allVerified ? signOff : 'Sign Off Anyway'}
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
    </div>
  );

  /* ---- Payments ---- */
  const splitCard = <SplitCard p={p} padding={mobile ? 'medium' : 'large'} onSay={say} />;
  const paymentsTab = (
    <div className="hc-proj-stack">
      {/* One waiting on you comes first */}
      {split && splitCard}
      {p.pro && p.phase >= 0 && <PriceCard p={p} padding={mobile ? 'medium' : 'large'} onLimit={() => setDialog('goals')} onFeedback={tellAgent} />}
      {p.outside && p.phase >= 2 && <LoggedCard p={p} padding={mobile ? 'medium' : 'large'} onLog={() => setDialog('log-payment')} onSay={say} />}
      {!split && splitCard}
      {!p.outside && <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-proj-pay">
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
      </Card>}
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
              <Button variant="secondary" size="small" leadingIcon="download" onClick={() => say('Downloaded the receipt.')}>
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
      </div>
      <ConversationsList convos={convos} empty={p.pro ? `No messages yet. Message ${p.pro.name} about the visit or the work.` : 'No messages yet.'} />
    </Card>
  );

  /* ---- Plan ---- */
  const pad = mobile ? 'medium' : 'large';
  const planTab = (
    <div className="hc-proj-stack">
      <ScheduleCard p={p} side="you" padding={pad} onSay={say} />
      <PlanCard p={p} padding={pad} onGoals={() => setDialog('goals')} />
      {p.phase === 2 && <ReadyCard p={p} padding={pad} onAccess={() => setDialog('access')} />}
      {!p.closed && (p.outside ? <TrackingQuestions p={p} padding={pad} onSay={say} /> : <ProjectAsk p={p} padding={pad} onSay={say} />)}
      <AgreedAnswers p={p} padding={pad} />
    </div>
  );

  /* ---- Activity (was Updates): everything done ---- */
  const activityTab = (
    <div className="hc-proj-stack">
      {p.outside && !p.closed && <OwnUpdate p={p} padding={pad} />}
      <ActivityTab p={p} padding={pad} />
    </div>
  );
  const readyLeft = p.phase === 2 && p.pro ? readyFor(p).filter((r) => !p.mine.ready?.includes(r.id)).length : 0;

  const tabs: PageTab[] = [
    { id: 'overview', label: 'Overview', content: overview },
    ...(p.pro && p.phase >= 0 ? [{ id: 'plan', label: 'Plan', count: readyLeft || undefined, content: planTab }] : []),
    { id: 'work', label: 'Work', count: p.scope.length && !p.mine.doneDirect ? `${verifiedCount}/${p.scope.length}` : undefined, content: workTab },
    { id: 'payments', label: 'Payments', content: paymentsTab },
    { id: 'activity', label: 'Activity', content: activityTab },
    ...(!p.outside || convos.length ? [{ id: 'conversations', label: 'Conversations', count: convos.length || undefined, content: convoTab }] : []),
    { id: 'documents', label: 'Documents', count: p.files.length + p.photos.length || undefined, content: docsTab },
  ];
  const tabsEl = <PageTabs tabs={tabs} label="Project sections" side={(panel) => <ActionsColumn rail={rail}>{panel}</ActionsColumn>} />;

  /* ---- Pop-ups ---- */
  const close = () => (setDialog(null), setFlagging(null), setSaying(null), setEditingFeedback(undefined), setProblemNote(''));
  const done = (m: string) => (close(), say(m));
  const dialogEl = (() => {
    switch (dialog) {
      case 'section':
        return section && <SectionDialog p={p} s={section} onDone={done} onCancel={close} />;
      case 'early':
        return <EarlyDialog p={p} onDone={done} onCancel={close} />;
      case 'tip':
        return <TipDialog p={p} onDone={done} onCancel={close} />;
      case 'card':
        return <CardDialog p={p} onDone={done} onCancel={close} />;
      case 'log-payment':
        return <LogPaymentDialog p={p} onDone={done} onCancel={close} />;
      case 'pro-feedback':
        return <ProFeedbackDialog p={p} was={editingFeedback} onProblem={canReport ? (note) => (setProblemNote(note), setDialog('problem')) : undefined} onDone={done} onCancel={close} />;
      case 'extra-work':
        return <ExtraWorkDialog p={p} onDone={done} onCancel={close} />;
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
        return <VisitDialog p={p} side="you" first={!visit && !(moving === 'ask' && visitAsk)} visit={moving === 'ask' ? visitAsk : visit} onSay={(m) => (close(), say(m))} onCancel={close} />;
      case 'visit':
        return <VisitDialog p={p} side="you" fix={p.stage === 'disputed' || p.stage === 'done'} onSay={(m) => (close(), say(m))} onCancel={close} />;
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
            title={due ? `Sign off and pay ${money(due)}?` : 'Sign off?'}
            description={allVerified ? `You verified all ${p.scope.length} items.` : `You verified ${verifiedCount} of ${p.scope.length}. Signing off says you’re happy with all of it.`}
            fields={[]}
            values={{}}
            submitLabel={signOff}
            onSave={() => (record(p, { by: 'you', title: due ? `Signed off and paid ${money(due)}` : 'Signed off' }, (s) => ({ ...s, signedOff: true })), close(), say(due ? `Signed off. ${money(Math.round(due * 0.9))} goes to ${p.pro?.name ?? 'the pro'} now.` : 'Signed off.'), p.pro && setDialog('rate'))}
            onCancel={close}
          >
            <ul className="hc-proj-dialog-list">
              <li className="hc-medium">
                <Icon name="dollar-sign" size={20} /> {due ? `${money(Math.round(due * 0.9))} is paid to the pro now. ` : ''}{money(total - p.money.logged - Math.round((total - p.money.logged) * 0.9))} {due < total - p.money.logged ? 'in all waits 30 days' : 'waits 30 days'}, in case something comes back.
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
            values={{ note: problemNote || Object.values(flags).join('. '), wants: p.mine.wants ?? WANTS[0] }}
            submitLabel="Freeze Payment and Tell the Pro"
            submitVariant="destructive"
            onSave={(v) => (record(p, { by: 'you', title: 'Reported a problem', detail: `${v.wants}. Payment is frozen.`, words: v.note }, (s) => ({ ...s, problem: v.note, wants: v.wants, fixed: false, saysFixed: undefined, support: undefined, checkin: undefined })), canWrite(p) && tellVendors(p, [`Something’s wrong: ${v.note}. They’d like: ${v.wants.toLowerCase()}. Payment is frozen until it’s sorted out.`]), goTab('work'), close(), say('Payment frozen. The pro has been asked to come back.'))}
            onCancel={close}
          />
        );
      case 'rate':
        return (
          <ReviewDialog
            title={myReview ? `Your review of ${p.pro?.name}` : `How did ${p.pro?.name ?? 'the pro'} do?`}
            description={`${p.title} · ${p.ref}`}
            reminder={!myReview && <FeedbackSoFar p={p} />}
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
              fields={[{ key: 'slot', label: 'Visit Time', field: { kind: 'select', options: ['Mon, Nov 23, 9–11 AM', 'Tue, Nov 24, 1–3 PM', 'Wed, Nov 25, 8–10 AM'] } }]}
              values={{ slot: 'Mon, Nov 23, 9–11 AM' }}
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
      <MobileShell className="hc-proj-host" header={{ title: 'Project', action: pencil || undefined }} bottom={<PhoneActions rail={rail} />}>
        <StickyTitle>
          <h1 className="hc-h3">{p.title}</h1>
        </StickyTitle>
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
        <StickyTitle className="hc-proj-head">
          <h1 className="hc-h2">{p.title}</h1>
          {pencil}
          {pill}
          {switcher}
        </StickyTitle>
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
