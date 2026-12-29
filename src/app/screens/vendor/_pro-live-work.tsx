import { useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { FormDialog } from '../../shells/EditDialog';
import { projectMoney as money, type ChangeOrder, type Project } from '../homeowner/_project-data';
import { answerChange, askLater, canSplit, comeBack, confirmVisit, flagsOf, isVerified, itemDone, openAsks, passAsk, priceAsk, replyChange, replyFeedback, samplePrice, rightChecks, sendProof, suggestChange } from '../homeowner/_project-watch';
import { shortDay } from '../homeowner/_request-changes';
import '../homeowner/_quote-page.css';
import { canWork, removeItem, saveItem } from './_pro-plan';
import { FeedbackText } from '../homeowner/_project-feedback';
import type { ExtraAsk, ProFeedback } from '../homeowner/_project-state';
import { ListCard, type ListRow } from './_pro-plan-parts';
import { ProCard } from './_pro-signup';

/**
 * Review change (projects both sides share): the pro's side of the work on a job they won from a homeowner's request
 * (V12 ?job=<id>, _pro-live-job.tsx): what the homeowner or their agent is waiting on, the checklist (each item done with
 * a photo, and work the pro adds), extra charges, and how it'll be judged. All of it is on the homeowner's project at once
 * (homeowner/_project-page.tsx). Their spending limit isn't shown, only that an extra needs their OK.
 */
type Say = (message: string) => void;

const waitingFor = (p: Project) => ({
  asked: p.changeOrders.filter((c) => c.asked && !c.reply && c.status === 'Waiting on you'),
  photos: p.scope.filter((s) => p.mine.proof?.[s.id] === 'asked'),
  flags: p.scope.filter((s) => flagsOf(p)[s.id]),
  asks: canWork(p) ? openAsks(p) : [],
  split: !!p.mine.plan?.wantsSections && !p.mine.plan.proposed && canSplit(p),
});
/** How many things the homeowner or their agent is waiting on */
export const waitingCount = (p: Project) => {
  const { asked, photos, flags, asks, split } = waitingFor(p);
  return asked.length + photos.length + flags.length + asks.length + (split ? 1 : 0) + (p.mine.checkin === 'asked' ? 1 : 0) + (p.stage === 'disputed' && !p.mine.saysFixed ? 1 : 0);
};

export function WaitingOnPro({ p, say, onSplit }: { p: Project; say: Say; /** To the Work tab, where the sections are */ onSplit: () => void }) {
  const open = p.phase === 2;
  const { asked, photos, flags, asks, split } = waitingFor(p);
  const [answering, setAnswering] = useState<{ ask: ExtraAsk; can: boolean } | null>(null);
  const offer = (c: ChangeOrder) => answerChange(p, c);
  if (!waitingCount(p)) return null;
  return (
    <ProCard title="Waiting on You" aside={<StatusPill label="Needs an answer" tone="warning" />}>
        <ul className="hc-live-asks">
          {p.stage === 'disputed' && !p.mine.saysFixed && (
            <li>
              <div>
                <p className="hc-medium-semibold">Something isn’t right{p.mine.problem ? `: “${p.mine.problem}”` : ''}</p>
                <p className="hc-small hc-muted">{p.mine.wants ? `They asked for: ${p.mine.wants}. ` : ''}Payment is frozen. You have 2 days to come back.</p>
              </div>
              <Button size="small" onClick={() => (comeBack(p), say('They’ve been asked to check it again.'))}>
                We’ve Fixed It
              </Button>
            </li>
          )}
          {p.mine.checkin === 'asked' && (
            <li>
              <div>
                <p className="hc-medium-semibold">{open ? `Are you still coming ${p.visit?.when ?? 'as planned'}?` : 'How is it going?'}</p>
                <p className="hc-small hc-muted">Asked by their agent</p>
              </div>
              <Button size="small" onClick={() => (confirmVisit(p), say('Answer sent.'))}>
                {open ? 'Yes, We’re Set' : 'All on Track'}
              </Button>
            </li>
          )}
          {asks.map((a) => (
            <li key={a.id}>
              <div>
                <p className="hc-medium-semibold">Could you also do this? {a.text}</p>
                <p className="hc-small hc-muted">{a.note ? `“${a.note}” ` : ''}They’d like a price first{a.files?.length ? `. They sent ${a.files.length === 1 ? 'a file' : `${a.files.length} files`}` : ''}</p>
              </div>
              <div className="hc-live-asks__btns">
                <Button size="small" onClick={() => setAnswering({ ask: a, can: true })}>
                  Give a Price
                </Button>
                <Button size="small" variant="secondary" onClick={() => setAnswering({ ask: a, can: false })}>
                  Can’t Do It
                </Button>
              </div>
            </li>
          ))}
          {split && (
            <li>
              <div>
                <p className="hc-medium-semibold">Could they pay by section?</p>
                <p className="hc-small hc-muted">Split the work into parts they can check and pay for one at a time</p>
              </div>
              <Button size="small" onClick={onSplit}>
                Set Sections
              </Button>
            </li>
          )}
          {asked.map((c) => (
            <li key={c.label}>
              <div>
                <p className="hc-medium-semibold">
                  Why is “{c.label}” {money(c.amount)} more?
                </p>
                <p className="hc-small hc-muted">Their answer waits on yours</p>
              </div>
              <div className="hc-live-asks__btns">
                <Button size="small" onClick={() => (replyChange(p, c, offer(c)), say('New price sent.'))}>
                  {offer(c).amount ? `Offer ${money(offer(c).amount)}` : 'Take Off the Charge'}
                </Button>
                <Button size="small" variant="secondary" onClick={() => (replyChange(p, c, { amount: c.amount, reply: 'It covers the part and the extra time, so I can’t go lower.' }), say('Answer sent.'))}>
                  Keep the Price
                </Button>
              </div>
            </li>
          ))}
          {photos.map((s) => (
            <li key={s.id}>
              <div>
                <p className="hc-medium-semibold">Send a clear photo: {s.text}</p>
                <p className="hc-small hc-muted">They want to see it before they sign off</p>
              </div>
              <Button size="small" onClick={() => (sendProof(p, s.id), say('Photo sent.'))}>
                Send Photo
              </Button>
            </li>
          ))}
          {flags.map((s) => (
            <li key={s.id}>
              <div>
                <p className="hc-medium-semibold">They flagged: {s.text}</p>
                <p className="hc-small hc-muted">“{flagsOf(p)[s.id]}”</p>
              </div>
            </li>
          ))}
        </ul>
        {answering?.can && (
          <FormDialog
            title="Give a Price"
            description={`${answering.ask.text}. It’s added to the job once they approve it.`}
            fields={[
              { key: 'amount', label: 'Extra charge', field: { kind: 'number', placeholder: `e.g. ${samplePrice(p)}` }, validate: (x) => (Number(x) >= 0 ? undefined : 'Enter an amount, or 0 for no charge.'), helper: 'Enter 0 if it’s no extra charge' },
              { key: 'why', label: 'What it covers', optional: true, field: { kind: 'text', placeholder: 'e.g. The part and half an hour' } },
            ]}
            values={{ amount: '', why: '' }}
            submitLabel="Send the Price"
            onSave={(v) => (priceAsk(p, answering.ask, Number(v.amount), v.why && v.why.replace(/([^.!?])$/, '$1.')), setAnswering(null), say('Price sent. You’ll hear when they answer.'))}
            onCancel={() => setAnswering(null)}
          />
        )}
        {answering && !answering.can && (
          <FormDialog
            title="Can’t Do This One?"
            description={answering.ask.text}
            fields={[{ key: 'why', label: 'Why', optional: true, field: { kind: 'text', placeholder: 'e.g. We don’t do drains' } }]}
            values={{ why: '' }}
            submitLabel="Tell Them"
            onSave={(v) => (passAsk(p, answering.ask, v.why && v.why.replace(/([^.!?])$/, '$1.')), setAnswering(null), say('They know you can’t do that one.'))}
            onCancel={() => setAnswering(null)}
          />
        )}
    </ProCard>
  );
}

/** How the homeowner says it's going, while there's time to act on it */
export function FeedbackCard({ p, say }: { p: Project; say: Say }) {
  const [to, setTo] = useState<ProFeedback | null>(null);
  const list = p.mine.proFeedback ?? [];
  if (!list.length) return null;
  return (
    <ProCard title="How They Say It’s Going">
      <p className="hc-small hc-muted">Only you see this. It isn’t a review and doesn’t change your score.</p>
      <ul className="hc-given">
        {[...list].reverse().map((f) => (
          <li key={f.id}>
            <FeedbackText f={f} />
            {!f.reply && (
              <Button size="small" variant="secondary" aria-label={`Reply to ${f.how} feedback`} onClick={() => setTo(f)}>
                Reply
              </Button>
            )}
          </li>
        ))}
      </ul>
      {to && (
        <FormDialog
          title="Reply to Their Feedback"
          fields={[{ key: 'reply', label: 'Your reply', missingText: 'Write a reply.', field: { kind: 'text', placeholder: 'e.g. Thanks. We’ll sweep up before we go.' } }]}
          values={{ reply: '' }}
          submitLabel="Send Reply"
          onSave={(v) => (replyFeedback(p, to.id, v.reply), setTo(null), say('Reply sent.'))}
          onCancel={() => setTo(null)}
        />
      )}
    </ProCard>
  );
}

/** The checklist: what was agreed, then what the pro added */
export function WorkCard({ p }: { p: Project }) {
  const open = p.phase === 2;
  const working = p.stage === 'in-progress';
  const can = canWork(p);
  const inSection = (id: string) => p.sections.find((x) => x.items.includes(id))?.name;
  const rows: ListRow[] = p.scope.map((s) => ({
    id: s.id,
    text: s.text,
    icon: <Icon name={s.proDone ? 'success' : 'checklist'} size={20} />,
    sub: [s.proDone ? (isVerified(p, s) ? 'Verified by the homeowner' : s.photo ? 'Done, with a photo' : 'Done, no photo') : '', s.added ? 'Added by you' : '', s.extra !== undefined ? 'Extra work they approved' : '', inSection(s.id) ?? ''].filter(Boolean).join(' · ') || undefined,
    tail: working && !s.proDone && (
      <div className="hc-live-asks__btns">
        <Button size="small" aria-label={`Done with photo: ${s.text}`} onClick={() => itemDone(p, s, true)}>
          Done, Add Photo
        </Button>
        <Button size="small" variant="secondary" aria-label={`Done without a photo: ${s.text}`} onClick={() => itemDone(p, s, false)}>
          No Photo
        </Button>
      </div>
    ),
    edit: s.added && can && !s.proDone ? { values: { text: s.text }, onSave: (v) => saveItem(p, { id: s.id, text: v.text }), onRemove: () => removeItem(p, s) } : undefined,
  }));
  return (
    <ListCard
      title="Work Checklist"
      kind="work"
      intro={open ? 'The homeowner has the same list. What you agreed in your quote stays; you can add to it.' : working ? 'Mark each item as you finish it. A photo helps them sign off sooner.' : p.stage === 'done' ? 'Signed off by the homeowner.' : p.phase === 3 ? p.mine.saysFixed ? 'Paused until they say it’s fixed.' : 'Paused until what they reported is put right.' : 'They’re checking each item before they sign off.'}
      rows={rows}
      empty="Nothing on the list yet."
      addNote="It’s part of the price they agreed. If it costs more, use Ask for More instead."
      onAdd={can ? (v) => saveItem(p, { text: v.text }) : undefined}
      after={
        p.changeOrders.length > 0 && (
          <div>
            {p.changeOrders.map((c) => (
              <p key={c.label} className="hc-medium">
                {c.label}, {c.amount ? `${money(c.amount)} more` : 'no extra charge'}: <strong>{c.status === 'Waiting on you' ? 'Waiting on them' : c.status}</strong>
              </p>
            ))}
          </div>
        )
      }
    />
  );
}

export function JudgeCard({ p }: { p: Project }) {
  return (
    <ProCard title="How They’ll Judge It">
      <p className="hc-small hc-muted">What they’ll try before they sign off{p.needBy ? `. They’d like it done by ${shortDay(p.needBy)}` : ''}.</p>
      <ul className="hc-pf-bullets hc-pf-bullets--good">
        {rightChecks(p).map((c) => (
          <li key={c.text} className="hc-medium">
            <Icon name="check" size={20} /> {c.text}
          </li>
        ))}
      </ul>
    </ProCard>
  );
}

/** Ask for a new time, or for more money */
export function WorkDialogs({ p, dialog, say, onClose }: { p: Project; dialog: 'late' | 'change'; say: Say; onClose: () => void }) {
  return (
    <>
      {dialog === 'late' && (
        <FormDialog
          title="Ask for a New Time"
          description="They can say yes, or pick another. The visit stays as it is until they do."
          fields={[
            { key: 'when', label: 'New time', field: { kind: 'select', options: ['Fri, Nov 21, 1–3 PM', 'Mon, Nov 24, 9–11 AM', 'Tue, Nov 25, 1–3 PM'] } },
            { key: 'why', label: 'Why', field: { kind: 'text', placeholder: 'e.g. The part comes tomorrow' } },
          ]}
          values={{ when: 'Fri, Nov 21, 1–3 PM', why: '' }}
          submitLabel="Ask"
          onSave={(v) => (askLater(p, v.when, v.why.replace(/([^.!?])$/, '$1.')), say('Asked. You’ll hear when they answer.'))}
          onCancel={() => onClose()}
        />
      )}
      {dialog === 'change' && (
        <FormDialog
          title="Ask for More"
          description="For work that isn’t in your quote. Don’t start it until they say yes."
          fields={[
            { key: 'label', label: 'What it is', field: { kind: 'text', placeholder: 'e.g. Replace the drain valve' } },
            { key: 'amount', label: 'Extra charge', field: { kind: 'number', placeholder: 'e.g. 45' }, validate: (v) => (Number(v) > 0 ? undefined : 'Enter an amount above 0.') },
            { key: 'why', label: 'Why it’s needed', field: { kind: 'text', placeholder: 'e.g. It’s stuck and won’t close' } },
          ]}
          values={{ label: '', amount: '', why: '' }}
          submitLabel="Ask for Their OK"
          onSave={(v) => (suggestChange(p, { label: v.label.trim(), amount: Number(v.amount), why: v.why.replace(/([^.!?])$/, '$1.') }), say('Asked. You’ll hear when they answer.'))}
          onCancel={() => onClose()}
        />
      )}
    </>
  );
}
