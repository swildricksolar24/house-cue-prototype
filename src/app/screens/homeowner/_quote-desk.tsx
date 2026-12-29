import { Fragment, useEffect, useState } from 'react';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Icon } from '../../../components/Icon/Icon';
import { choosePro, ensureQuoteConvo, useMessagesChanged } from '../../messages/store';
import { getOwnerJob, updateOwnerJob } from '../../prototype/ownerJobs';
import { nudgeForAnswers, openFor, sampleAnswers, useQuestionsChanged, vendorId, type Question } from '../../questions/store';
import { FormDialog } from '../../shells/EditDialog';
import { factorsOf, inTheRunning, placeOn } from '../../standing/rank';
import { PRO_NAME, recordView, sentQuote } from '../../standing/store';
import { AgentFeedbackDialog, type FeedbackOn } from './_agent-feedback';
import { MoreQuotesDialog, RecommendProDialog } from './_more-quotes';
import type { QuoteActions } from './_pro-flyout';
import { splitText } from './_sections';
import { projectMoney as money, setProjectState, type Project, type ProjectQuote } from './_project-data';
import type { ProjectEdit } from './_project-edits';
import { messagePro, partyFor, slotsFor } from './_project-parts';
import { withLog } from './_project-state';
import { AddAnswerDialog, answerSoon, AskDialog, ChooseNotes } from './_quote-questions';
import { DeadlineDialog, nudgeVendors } from './_request-changes';
import { RequestQuotesDialog } from './_request-quotes';
import { FeedbackDialog, undoDeclined } from './_vendor-feedback';

/**
 * Review change: what you can do on a quote request, and the pop-up each one opens: approve it, choose, ask, decline, an
 * estimate visit, more quotes, change or cancel it. Shared by the quote's page (_quote-page.tsx) and its flyout on the
 * Quotes list (_quote-flyout.tsx). Render `dialogEl` beside a flyout, not in it; `toast` is what just happened.
 */
const CARD = 'Visa ending 4242';
type Dialog = null | 'edit' | 'deadline' | 'decline' | 'choose' | 'estimate' | 'more' | 'recommend' | 'cancel' | 'ask' | 'ask-agent' | 'ask-one' | 'answer' | 'feedback' | 'agent-feedback';

export function useQuoteDesk(p: Project, edit: ProjectEdit | undefined, { onBooked, onMessage }: { /** A vendor was chosen: it's a project now */ onBooked: () => void; /** A conversation is about to dock: make way for it */ onMessage: () => void }) {
  useMessagesChanged();
  useQuestionsChanged();
  const ref = p.quoteRef!;
  const set = (change: Parameters<typeof setProjectState>[1]) => setProjectState(p.id, change);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [picked, setPicked] = useState<ProjectQuote | null>(null);
  /** The one whose answer you're adding */
  const [question, setQuestion] = useState<Question | null>(null);
  /** What the feedback for your agent is on */
  const [feedbackOn, setFeedbackOn] = useState<FeedbackOn>('job');
  const [toast, say] = useState('');
  const open = p.isQuote && !p.closed;
  const inQuotes = p.quotes.filter((q) => q.price && q.status !== 'waiting' && q.status !== 'declined');
  const estimates = p.mine.estimates ?? {};

  // Prototype: what went out with the request comes back answered with each quote
  // (not the sample pro's own quote, sent from their side: they answer for themselves)
  const cameIn = inQuotes.filter((q) => q.pro !== PRO_NAME || !sentQuote(p.id)).map((q) => vendorId(q.pro)).filter((v) => openFor(ref, v).some((x) => x.first));
  useEffect(() => {
    if (open && cameIn.length) sampleAnswers(ref, cameIn);
  }, [ref, open, cameIn.join()]);

  const getMore = () => setDialog('more');
  const nudge = (names: string[]) => say(nudgeVendors(p, names));
  const tellAgent = (on: FeedbackOn) => (setFeedbackOn(on), setDialog('agent-feedback'));
  /** You've opened this vendor's quote: they can see that, and it counts as reviewed */
  const seen = (name: string) => {
    recordView(ref, vendorId(name));
    if (!p.mine.reviewed?.includes(name)) set((s) => (s.reviewed?.includes(name) ? s : { ...s, reviewed: [...(s.reviewed ?? []), name] }));
  };
  const approve = () => (
    set((s) => withLog({ ...s, approved: true, declined: false }, 'You approved getting quotes', 'Your request goes to 3 pros: what’s wrong, your photos and when you’re home. Not your phone number, gate code or full address.')),
    say('Approved. Your agent is asking 3 pros for quotes.')
  );
  /** A declined or cancelled request, open again */
  const reopen = () => set((s) => withLog({ ...s, declined: false, reopened: true, cancelled: false }, 'You reopened the request'));
  /** The one confirmation: the vendor is booked, the quote closes and the project starts, with everything carried over */
  const choose = (q: ProjectQuote, when: string) => {
    set((s) => withLog({ ...s, chosen: q.pro, booked: { when, method: CARD }, cancelled: undefined }, `You chose ${q.pro}`, `${money(q.price!)} · visit ${when} · held on your ${CARD}`));
    if (getOwnerJob(p.id)) updateOwnerJob(p.id, { stage: 'booked', proName: q.pro, visit: when });
    const party = partyFor(q.pro, q.trade);
    ensureQuoteConvo(party, ref, p.title, []);
    // The others hear what decided it, by what you said matters most; never who or how much
    const running = inTheRunning(p.quotes);
    const reasons = Object.fromEntries(
      running
        .filter((x) => x.pro !== q.pro)
        .map((x) => {
          const beat = factorsOf(p.priorities).find((f) => (placeOn(f, q, running)?.at ?? 0) < (placeOn(f, x, running)?.at ?? 0));
          return [vendorId(x.pro), beat ? `We went with a pro who did better on ${beat.toLowerCase()}.` : 'It was close. We went with another pro this time.'];
        }),
    );
    choosePro(ref, party, reasons, p.ref);
    onBooked();
  };

  const actions: QuoteActions = {
    open,
    onChoose: (q) => (setPicked(q), setDialog('choose')),
    // Who comes up with the questions first; then the conversation docks on the page, and the flyout makes way for it
    onAsk: (q) => (open && q.status === 'in' ? (setPicked(q), setDialog('ask-one')) : (onMessage(), messagePro(p, q.pro, q.trade, 'question'))),
    onDecline: (q) => (setPicked(q), setDialog('feedback')),
    onUndo: (q) => say(undoDeclined(p, q)),
    onEstimate: (q) => (setPicked(q), setDialog('estimate')),
    onAskAll: (agent) => setDialog(agent ? 'ask-agent' : 'ask'),
    onAnswer: (q, x) => (setPicked(q), setQuestion(x), setDialog('answer')),
    onNudgeAnswers: (q) => (nudgeForAnswers(ref, p.title, partyFor(q.pro, q.trade)), say(`Nudged ${q.pro} for answers.`)),
    onFeedback: tellAgent,
  };

  const close = () => (setDialog(null), setPicked(null), setQuestion(null));
  const others = picked ? inQuotes.filter((q) => q.pro !== picked.pro).length : 0;
  const dialogEl = (() => {
    switch (dialog) {
      case 'edit':
        return (
          <RequestQuotesDialog project={p} onSaved={(m) => (close(), say(m))} onClose={close} />
        );
      case 'deadline':
        return <DeadlineDialog p={p} onDone={(m) => (close(), say(m))} onCancel={close} />;
      case 'ask':
      case 'ask-agent':
        return <AskDialog p={p} start={dialog === 'ask-agent' ? 'agent' : undefined} onDone={(m) => (close(), say(m))} onCancel={close} />;
      case 'ask-one':
        return picked && <AskDialog p={p} q={picked} onDone={(m) => (close(), onMessage(), say(m), messagePro(p, picked.pro, picked.trade, 'question'), answerSoon(ref, vendorId(picked.pro)))} onCancel={close} />;
      case 'answer':
        return picked && question && <AddAnswerDialog p={p} q={picked} question={question} onDone={(m) => (close(), say(m))} onCancel={close} />;
      case 'agent-feedback':
        return <AgentFeedbackDialog p={p} on={feedbackOn} onDone={(m) => (close(), say(m))} onCancel={close} />;
      case 'feedback':
        return picked && <FeedbackDialog p={p} q={picked} onDone={(m) => (close(), say(m))} onCancel={close} />;
      case 'choose':
        return (
          picked && (
            <FormDialog
              title={`Choose ${picked.pro}?`}
              description="This books the visit and starts your project."
              fields={[{ key: 'slot', label: 'Visit Time', field: { kind: 'select', options: estimates[picked.pro] ? [...new Set([estimates[picked.pro], ...slotsFor(picked)])] : slotsFor(picked) } }]}
              values={{ slot: slotsFor(picked)[0] }}
              submitLabel={`Choose and Hold ${money(picked.price!)}`}
              onSave={(v) => choose(picked, v.slot)}
              onCancel={close}
            >
              <div>
                <DetailRow label="Price" value={money(picked.price!)} />
                <DetailRow label="Included" value={picked.includes.join(', ')} />
                <DetailRow label="Not Included" value={picked.excludes.join(', ')} />
                <DetailRow label="Warranty" value={picked.warranty} />
              </div>
              <ul className="hc-proj-dialog-list">
                <ChooseNotes p={p} q={picked} />
                <li className="hc-medium">
                  <Icon name="credit-card" size={20} /> {picked.inNetwork ? `${money(picked.price!)} is held on your ${CARD}, not charged. ${picked.sections?.length ? `It’s paid in ${picked.sections.length} parts, each after you check it: ${splitText(picked.sections)}.` : 'It’s paid after you check the work and sign off.'}` : `${picked.deposit}.`}
                </li>
                {others > 0 && (
                  <li className="hc-medium">
                    <Icon name="chat" size={20} /> The other {others === 1 ? 'pro is' : `${others} pros are`} told you went with someone else, and what decided it. Not who, or their price.
                  </li>
                )}
                <li className="hc-medium">
                  <Icon name="tasks" size={20} /> Your photos, messages and this quote carry over to the project.
                </li>
              </ul>
            </FormDialog>
          )
        );
      case 'estimate':
        return (
          picked && (
            <FormDialog
              title="Ask for an estimate visit"
              description={`${picked.pro} comes to look and confirms the price. It doesn’t choose them: this stays a quote.`}
              fields={[{ key: 'slot', label: 'Visit Time', field: { kind: 'select', options: slotsFor(picked) } }]}
              values={{ slot: slotsFor(picked)[0] }}
              submitLabel="Ask for This Time"
              onSave={(v) => (set((s) => withLog({ ...s, estimates: { ...(s.estimates ?? {}), [picked.pro]: v.slot } }, `You approved an estimate visit with ${picked.pro}`, `${v.slot} · $45, set by the pro and paid at the visit`)), close(), say(`Asked ${picked.pro} for ${v.slot}.`))}
              onCancel={close}
            >
              <DetailRow label="Estimate Visit Fee" value="$45, set by the pro" />
            </FormDialog>
          )
        );
      case 'decline':
        return (
          <FormDialog
            title="Decline this request?"
            description="No pros are asked. You can reopen it later."
            fields={[{ key: 'why', label: 'Why', field: { kind: 'select', options: ['I’ll do it myself', 'Not needed anymore', 'Too expensive', 'Something else'] } }]}
            values={{ why: 'Not needed anymore' }}
            submitLabel="Decline"
            submitVariant="destructive"
            onSave={(v) => (set((s) => withLog({ ...s, declined: true, approved: false }, 'You declined the request', v.why)), close(), say('Declined.'))}
            onCancel={close}
          />
        );
      case 'cancel':
        return (
          <FormDialog
            title="Cancel this request?"
            description="The pros who were asked are told. Nothing is paid, and you can reopen it later."
            fields={[]}
            values={{}}
            submitLabel="Cancel Request"
            submitVariant="destructive"
            cancelLabel="Keep It"
            onSave={() => (set((s) => withLog({ ...s, cancelled: true }, 'You cancelled the request')), close(), say('Request cancelled.'))}
            onCancel={close}
          />
        );
      case 'more':
        return <MoreQuotesDialog p={p} edit={edit} onDone={(m) => (close(), say(m))} onCancel={close} />;
      case 'recommend':
        return <RecommendProDialog p={p} edit={edit} onDone={(m) => (close(), say(m))} onCancel={close} />;
      default:
        return null;
    }
  })();

  return { say, toast, setDialog, dialogEl: <Fragment key={dialog ?? 'none'}>{dialogEl}</Fragment>, actions, approve, reopen, getMore, nudge, seen };
}
