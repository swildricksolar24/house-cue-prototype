import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFlow } from '../../prototype/flow';
import type { ActionRow, RailAction } from './_actions-rail';
import { findPlanTask } from './_saved-tasks';
import { CallProDialog, DayDialog, downloadEvent, factsOf, FOLLOW_PAST, FOLLOW_WORD, MessageProDialog, useFollowUp } from './_task-kinds';
import { addDays, dayLabel, money, TODAY, type Task } from './_tasks';

/**
 * Review change: what a follow-up or a reminder is for, as its own first button: message the pro (or have the Agent do it),
 * renew, book a check, send the paperwork, pay, add to your calendar. Shared by its page (C12-task-detail.tsx) and its flyout
 * (_task-flyout.tsx). A task has none (`main` is null): its first button is Mark Done. `carry` is where it was opened from;
 * render `dialogEl` beside a flyout, not in it.
 */
type Dialog = null | 'message' | 'call' | 'renew' | 'pay' | 'provider';

export function useTaskNext(t: Task, fresh: boolean, { carry, onNote, onDone, onMessage }: { carry: string; /** Says what happened */ onNote: (text: string) => void; /** Mark it done */ onDone: () => void; /** A conversation is about to dock: make way for it */ onMessage?: () => void }) {
  const flow = useFlow();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = () => setDialog(null);
  const appliance = t.links.find((l) => l.kind === 'Appliance' && !!t.system && l.title.toLowerCase() === t.system.toLowerCase());
  const fu = useFollowUp(t, fresh, appliance?.id);
  const fact = factsOf(t);
  const provider = fact?.facts.provider;
  const proName = fu.pro?.replace(/\.$/, '');
  // Your plan's task fills Request Quotes in; a reminder starts a blank one
  const hirePro = () => (findPlanTask(t.id) ? flow.go('C13', `?task=${t.id}${carry}`) : flow.go('C13', '?from=plan'));
  const shopText = () => `Help me shop around for ${t.title.charAt(0).toLowerCase()}${t.title.slice(1)}${provider ? `. It's with ${provider}${fact?.facts.amount ? ` at ${fact.facts.amount}` : ''}` : ''}${t.snoozed ?? t.due ? `, due ${dayLabel((t.snoozed ?? t.due)!, true)}` : ''}.`;
  const followUp = () => {
    if (!fu.agent) return setDialog(fu.by === 'Call' ? 'call' : 'message');
    onMessage?.();
    fu.send(fu.agentText, { asAgent: true, channel: fu.by });
    onNote(`The Agent ${FOLLOW_PAST[fu.by]} ${proName} for you. You’ll see their answer here.`);
  };
  /** The main button already writes to the pro */
  const messages = t.type === 'Follow-up' && !!fu.pro && !fu.agent;

  let main: RailAction | null = null;
  let rows: ActionRow[] = [];
  if (t.type === 'Follow-up') {
    // Review change: the button follows how you follow up (Text, Call, Email or Message Pro…), or the Agent does it now
    main = fu.pro ? { label: fu.agent ? 'Have the Agent Follow Up Now' : `${FOLLOW_WORD[fu.by]} Pro…`, onClick: followUp } : fu.project ? { label: fu.project.kind === 'Quote' ? 'Open Quote' : 'Open Project', onClick: () => navigate(fu.project!.to) } : null;
    rows = [{ label: 'Ask Another Pro', icon: 'users', onClick: () => flow.go('C56', '?view=search') }];
  } else if (t.type === 'Reminder') {
    if (t.about === 'Renewal') {
      main = { label: 'Renew…', onClick: () => setDialog('renew') };
      rows = [{ label: 'Shop Around', icon: 'sparkle', onClick: () => flow.go('C09', `?draft=${encodeURIComponent(shopText())}`) }];
    } else if (t.about === 'Expiry') {
      main = { label: 'Book a Check Before It Ends', onClick: hirePro };
      if (provider) rows = [{ label: 'File a Claim…', icon: 'shield', onClick: () => setDialog('provider') }];
    } else if (t.about === 'Deadline' && fact) {
      main = { label: fact.facts.needs ? 'Send the Paperwork' : `Open the ${fact.link.type ?? 'Document'}`, onClick: () => navigate(fact.link.to) };
    } else if (t.about === 'Payment') {
      main = { label: 'Pay…', onClick: () => setDialog('pay') };
    } else if (t.about === 'Appointment') {
      main = { label: 'Add to Calendar', onClick: () => (downloadEvent(t), onNote('Saved a calendar file for the day. Open it to add it to your calendar.')) };
    }
    if (provider && fact?.facts.phone && t.about !== 'Expiry') rows = [...rows, { label: `Call ${provider}…`, icon: 'phone', onClick: () => setDialog('provider') }];
  }

  const dialogEl =
    dialog === 'message' ? (
      <MessageProDialog
        fu={fu}
        onSent={() => {
          close();
          // The nudge moves an earlier due date to 3 days out (nudgeTask)
          const back = addDays(TODAY, 3);
          const moved = !t.due || t.due < back;
          onNote(`${fu.by === 'Text' ? 'Texted' : fu.by === 'Email' ? 'Emailed' : 'Sent to'} ${proName}.${moved ? ` If there’s no answer, it’s due again ${dayLabel(back)}.` : ''}`);
          onMessage?.();
        }}
        onCancel={close}
      />
    ) : dialog === 'call' ? (
      <CallProDialog fu={fu} onLogged={() => (close(), onNote(`Logged your call with ${proName}.`), onMessage?.())} onCancel={close} />
    ) : dialog ? (
      <DayDialog
        title={dialog === 'renew' ? `Renew: ${fact?.link.title ?? t.title}` : dialog === 'pay' ? `Pay: ${t.title}` : t.about === 'Expiry' ? `File a Claim with ${provider}` : `Call ${provider}`}
        lead={
          dialog === 'renew'
            ? `Renew with ${provider ?? 'your provider'}, or shop around first. Mark it renewed once it’s done${t.repeat ? ' and next year’s reminder is set' : ''}.`
            : dialog === 'pay'
              ? `${t.amount != null ? `${money(t.amount)}. ` : ''}Pay it with ${provider ?? 'the company'}, then mark it paid.`
              : t.about === 'Expiry'
                ? 'Claim anything that’s wrong before it ends. Have the number ready when you call.'
                : 'Have the number ready when you call.'
        }
        facts={fact?.facts}
        submitLabel={dialog === 'renew' ? 'Mark Renewed' : dialog === 'pay' ? 'Mark Paid' : 'Done'}
        onSubmit={() => {
          close();
          if (dialog !== 'provider') onDone();
        }}
        onCancel={close}
      />
    ) : null;

  return { main, rows, fu, fact, followUp, messages, dialogEl };
}
