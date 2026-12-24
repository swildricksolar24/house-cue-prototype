import { useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { FormDialog } from '../../shells/EditDialog';
import { projectMoney as money, type ChangeOrder } from '../homeowner/_project-data';
import { answerChange, arrive, askLater, comeBack, confirmVisit, finish, flagsOf, isVerified, itemDone, onTheWay, replyChange, rightChecks, sendProof, suggestChange, waitingChange } from '../homeowner/_project-watch';
import { shortDay } from '../homeowner/_request-changes';
import '../homeowner/_quote-page.css';
import type { LiveRequest } from './_pro-live';
import { ProCard } from './_pro-signup';

/**
 * Review change (projects both sides share): the pro's side of the work on a job they won from a homeowner's request
 * (V12 ?job=<id>): on the way, start, each item done with a photo, ask for more, a new time, finish; and what the
 * homeowner or their agent is waiting on. All of it is on the homeowner's project at once (homeowner/_project-page.tsx).
 * Their spending limit isn't shown, only that an extra needs their OK.
 */
export function LiveWork({ r }: { r: LiveRequest }) {
  const { p } = r;
  const [dialog, setDialog] = useState<'late' | 'change' | null>(null);
  const [toast, setToast] = useState('');
  const say = (m: string) => (setToast(m), setDialog(null));
  const open = p.phase === 2;
  const working = p.stage === 'in-progress';
  const wait = waitingChange(p);
  const asked = p.changeOrders.filter((c) => c.asked && !c.reply && c.status === 'Waiting on you');
  const photos = p.scope.filter((s) => p.mine.proof?.[s.id] === 'asked');
  const flags = p.scope.filter((s) => flagsOf(p)[s.id]);
  const left = p.scope.filter((s) => !s.proDone).length;
  const offer = (c: ChangeOrder) => answerChange(p, c);
  const waitingOnYou = p.mine.checkin === 'asked' || asked.length > 0 || photos.length > 0 || flags.length > 0 || p.stage === 'disputed';
  return (
    <>
      {toast && (
        <Banner tone="success" title={toast} onClose={() => setToast('')}>
          {null}
        </Banner>
      )}
      {waitingOnYou && (
        <ProCard title="Waiting on You" aside={<StatusPill label="Needs an answer" tone="warning" />}>
          <ul className="hc-live-asks">
            {p.stage === 'disputed' && (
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
        </ProCard>
      )}

      {p.phase >= 2 && (
        <ProCard title="The Work">
          <p className="hc-small hc-muted">
            {open ? 'The homeowner sees each step as you take it.' : working ? 'Mark each item as you finish it. A photo helps them sign off sooner.' : p.stage === 'done' ? 'Signed off by the homeowner.' : 'They’re checking each item before they sign off.'}
          </p>
          {p.mine.late && open && <p className="hc-medium">You asked to come {p.mine.late.when} instead. Waiting for their answer.</p>}
          <ol className="hc-live-items">
            {p.scope.map((s) => (
              <li key={s.id}>
                <Icon name={s.proDone ? 'success' : 'checklist'} size={20} />
                <div>
                  <p className="hc-medium">{s.text}</p>
                  {s.proDone && <p className="hc-small hc-muted">{isVerified(p, s) ? 'Verified by the homeowner' : s.photo ? 'Done, with a photo' : 'Done, no photo'}</p>}
                </div>
                {working && !s.proDone && (
                  <div className="hc-live-asks__btns">
                    <Button size="small" aria-label={`Done with photo: ${s.text}`} onClick={() => itemDone(p, s, true)}>
                      Done, Add Photo
                    </Button>
                    <Button size="small" variant="tertiary" aria-label={`Done without a photo: ${s.text}`} onClick={() => itemDone(p, s, false)}>
                      No Photo
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ol>
          {(open || working) && (
            <div className="hc-live-asks__btns">
              {open && !p.mine.work?.way && (
                <Button disabled={!p.visit} onClick={() => (onTheWay(p), say('They know you’re on the way.'))}>
                  We’re on the Way
                </Button>
              )}
              {open && p.mine.work?.way && <Button onClick={() => (arrive(p), say('Started. They can follow along.'))}>Start Work</Button>}
              {open && !p.mine.work?.way && p.visit && !p.mine.late && (
                <Button variant="secondary" onClick={() => setDialog('late')}>
                  Ask for a New Time
                </Button>
              )}
              {working && (
                <Button disabled={left > 0 || !!wait} onClick={() => (finish(p), say('They’ve been asked to check the work.'))}>
                  {left ? `Finish (${left} Left)` : 'Finish the Work'}
                </Button>
              )}
              {working && (
                <Button variant="secondary" disabled={!!wait} onClick={() => setDialog('change')}>
                  {wait ? 'Waiting for Their OK' : 'Ask for More'}
                </Button>
              )}
            </div>
          )}
          {p.changeOrders.map((c) => (
            <p key={c.label} className="hc-medium">
              {c.label}, {c.amount ? `${money(c.amount)} more` : 'no extra charge'}: <strong>{c.status === 'Waiting on you' ? 'Waiting on them' : c.status}</strong>
            </p>
          ))}
        </ProCard>
      )}

      <ProCard title="How They’ll Judge It">
        <p className="hc-small hc-muted">What they’ll try before they sign off{p.needBy ? `. They’d like it done by ${shortDay(p.needBy)}` : ''}.</p>
        <ul className="hc-pf-bullets hc-pf-bullets--good">
          {rightChecks(p).map((c) => (
            <li key={c.text} className="hc-medium">
              <Icon name="check" size={20} /> {c.text}
            </li>
          ))}
        </ul>
        <p className="hc-small">
          <strong>Getting in:</strong> {p.mine.work?.way || working ? (p.mine.access ? `${p.mine.access.how}${p.mine.access.note ? `. “${p.mine.access.note}”` : ''}` : 'They haven’t said. Message them.') : 'You’ll see this once you’re on the way.'}
        </p>
      </ProCard>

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
          onCancel={() => setDialog(null)}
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
          onCancel={() => setDialog(null)}
        />
      )}
    </>
  );
}
