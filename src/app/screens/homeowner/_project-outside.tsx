import { useState, type ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Icon } from '../../../components/Icon/Icon';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input } from '../../../components/Input/Input';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { homeowner } from '../../data/sample';
import { isNewUser, newHomeowner } from '../../prototype/newUser';
import { updateOwnerJob } from '../../prototype/ownerJobs';
import { FormDialog, type FormDialogField } from '../../shells/EditDialog';
import { ExplainedTitle } from '../../shells/Explainer';
import { projectMoney as money, setProjectState, type Project, type ScopeItem } from './_project-data';
import type { NextButton } from './_project-parts';
import { withUpdate } from './_project-state';
import { QuietButtons, QuietList } from './_quiet-ui';
import { checkMine, quietables, record, watchOn, type Need } from './_project-watch';
import { ideasFor } from './_quote-questions';
import './_project-agent.css';
import './_project-outside.css';

/**
 * Review change (Tracking Only): a project whose vendor isn't on HouseCue. We haven't checked them, and the guarantees and
 * payment protection don't apply, so it only keeps track: your dates, price, notes, files and updates. Your agent still
 * suggests questions and looks at photos you add, but doesn't write to the vendor or say how it's going. They can be
 * invited; once they pass the checks and accept this job it's a full project, and payment protection starts when you put
 * the price on hold. The vendor's fields here are shared by Add Project, Convert to Project and Edit Vendor.
 */
type Pad = 'medium' | 'large';

/* ---------------- The vendor's details ---------------- */

const phoneError = (s: string) => (s.replace(/\D/g, '').length >= 10 ? undefined : 'Enter a phone number with its area code.');
const emailError = (s: string) => (/^\S+@\S+\.\S+$/.test(s.trim()) ? undefined : 'Enter an email like name@example.com.');

/** Who to ask for, and a phone number or an email: one is enough, so each is required only until the other is filled in */
export const contactFields = (more: Partial<FormDialogField> = {}): FormDialogField[] => [
  { key: 'contactName', label: 'Contact Name', optional: true, field: { kind: 'text', placeholder: 'e.g. Elaine Parker' }, helper: 'The person you deal with.', ...more },
  { key: 'phone', label: 'Phone', optional: (v) => !!v.email?.trim(), missingText: 'Enter a phone number or an email.', validate: phoneError, field: { kind: 'text', placeholder: 'e.g. 602-555-0148' }, ...more },
  { key: 'email', label: 'Email', optional: (v) => !!v.phone?.trim(), missingText: 'Enter an email or a phone number.', validate: emailError, helper: 'A phone number or an email is enough.', field: { kind: 'text', placeholder: 'e.g. office@example.com' }, ...more },
];

/** What you get, and don't, with a vendor who isn't on HouseCue */
export const TRACKING_NOTE =
  'You can add this vendor to keep track of the work. They’re not on HouseCue, so we haven’t checked their license or insurance, and our guarantees and payment protection don’t apply. Your agent can help with questions and check your photos, but can’t contact them for you.';

/* ---------------- The invite ---------------- */

/** What it says: your first name and the kind of work. Never the address, the price or your notes */
const inviteWords = (name: string, kind?: string) => {
  const first = (isNewUser('homeowner') ? newHomeowner().firstName : homeowner.firstName) || 'A homeowner';
  return `Hi ${name}, ${first} added you to a job on HouseCue${kind && !/^(General|Home services)$/.test(kind) ? ` (${kind})` : ''}. Join to see it, message ${first} and get paid through HouseCue. We check your license and insurance first.`;
};
export function sendInvite(id: string, to: { name: string; contactName?: string; email?: string; kind?: string }) {
  setProjectState(id, (s) => withUpdate({ ...s, network: 'invited' }, { by: 'you', title: `${s.network ? 'Sent the invite again to' : 'Invited'} ${to.name}`, detail: `HouseCue sent it by ${to.email ? 'email' : 'text'}`, words: inviteWords(to.contactName || to.name, to.kind) }));
}
const inviteTo = (p: Project) => ({ name: p.pro!.name, contactName: p.pro!.contactName, email: p.pro!.email, kind: p.category });

export function InviteDialog({ p, onDone, onCancel }: { p: Project; onDone: (message: string) => void; onCancel: () => void }) {
  const to = inviteTo(p);
  return (
    <FormDialog
      title={`Invite ${to.name}`}
      description={`HouseCue sends this to ${p.pro!.email || p.pro!.phone}. It doesn’t include your address, the price or your notes.`}
      fields={[]}
      values={{}}
      submitLabel="Send Invite"
      onSave={() => (sendInvite(p.id, to), onDone(`Invite sent to ${to.name}.`))}
      onCancel={onCancel}
    >
      <p className="hc-medium hc-proj-history__words">{inviteWords(to.contactName || to.name, to.kind)}</p>
    </FormDialog>
  );
}

export function VendorDialog({ p, onDone, onCancel }: { p: Project; onDone: (message: string) => void; onCancel: () => void }) {
  const pro = p.pro!;
  return (
    <FormDialog
      title="Edit Vendor"
      fields={[{ key: 'name', label: 'Business Name', missingText: 'Enter the business name.', field: { kind: 'text' } }, ...contactFields()]}
      values={{ name: pro.name, contactName: pro.contactName ?? '', phone: pro.phone, email: pro.email }}
      onSave={(v) => (updateOwnerJob(p.id, { proName: v.name.trim(), contactName: v.contactName.trim() || undefined, phone: v.phone.trim() || undefined, email: v.email.trim() || undefined, contact: undefined }), onDone('Vendor details saved.'))}
      onCancel={onCancel}
    />
  );
}

/** They've joined: the price goes on your card, and payment protection covers it from here */
export function ProtectDialog({ p, onDone, onCancel }: { p: Project; onDone: (message: string) => void; onCancel: () => void }) {
  return (
    <FormDialog
      title={`Hold ${money(p.total)} on your card?`}
      description={`It’s held on your Visa ending 4242 and paid to ${p.pro!.name} only when you sign off.`}
      fields={[]}
      values={{}}
      submitLabel={`Hold ${money(p.total)}`}
      onSave={() => (record(p, { by: 'you', title: `Put ${money(p.total)} on hold`, detail: 'Payment protection covers it from here' }, (s) => ({ ...s, protect: true })), onDone(`${money(p.total)} is held on your card. Payment protection covers this project now.`))}
      onCancel={onCancel}
    >
      <p className="hc-medium">Our guarantees and payment protection cover what’s paid through HouseCue from now on. Anything you already paid them yourself isn’t covered.</p>
    </FormDialog>
  );
}

/* ---------------- Overview ---------------- */

const INVITE = {
  none: { title: 'Want the Full Project?', pill: undefined },
  invited: { title: 'Want the Full Project?', pill: { label: 'Invited', tone: 'info' as const } },
  checking: { title: 'They’re Signing Up', pill: { label: 'Being Checked', tone: 'warning' as const } },
};

/** Overview, first: what this one does and doesn't do, and inviting them */
export function TrackingCard({ p, padding, onTab, onInvite }: { p: Project; padding: Pad; onTab: (tab: string) => void; onInvite: () => void }) {
  const w = watchOn(p);
  if (!w || !p.pro) return null;
  const at = p.mine.network === 'in' ? undefined : (p.mine.network ?? 'none');
  const name = p.pro.name;
  const go = (n: Need) => (
    <li key={n.id} className="hc-medium">
      <span>{n.text}</span>
      <div className="hc-need-foot">
        <Button variant="secondary" size="small" onClick={() => onTab(n.tab)}>
          {n.go}
        </Button>
        <QuietButtons item={quietables(p, [n])[0]} />
      </div>
    </li>
  );
  return (
    <Card padding={padding} gap={4} aria-labelledby="hc-po-tracking">
      <div className="hc-pa-head">
        <Icon name="information" size={24} />
        <ExplainedTitle k="project-tracking">
          <h2 id="hc-po-tracking" className="hc-large-bold">
            Tracking Only
          </h2>
        </ExplainedTitle>
      </div>
      <div>
        <p className="hc-large-bold">{w.title}</p>
        <p className="hc-medium">{w.body}</p>
      </div>
      {!p.closed && (
        <div className="hc-pa-sides">
          <div className="hc-pa-side">
            <h3 className="hc-small-bold hc-muted">What Your Agent Can Still Help With</h3>
            <ul className="hc-pf-bullets hc-pf-bullets--good">
              {w.doing.map((x) => (
                <li key={x} className="hc-medium">
                  <Icon name="check" size={20} /> {x}
                </li>
              ))}
            </ul>
          </div>
          {w.needs.length + w.quiet.length > 0 && (
            <div className="hc-pa-side">
              <h3 className="hc-small-bold hc-muted">Yours to Do</h3>
              {w.needs.length > 0 && <ul className="hc-pa-needs">{w.needs.map(go)}</ul>}
              <QuietList key={p.id} only="line" items={quietables(p, w.quiet)} />
            </div>
          )}
        </div>
      )}
      {!p.closed && at && (
        <div className="hc-pa-access">
          <div>
            <p className="hc-po-invite__title hc-medium-semibold">
              {INVITE[at].title} {INVITE[at].pill && <StatusPill {...INVITE[at].pill!} />}
            </p>
            <p className="hc-small">
              {at === 'checking'
                ? `We’re checking ${name}’s license and insurance. Once they pass and accept this job, you get the full project.`
                : `${at === 'invited' ? `We asked ${name} to join.` : `Invite ${name} to join HouseCue.`} If they pass our checks and accept this job, you get messages, progress updates and payment protection here.`}
            </p>
          </div>
          {at !== 'checking' && (
            <Button variant="secondary" size="small" onClick={onInvite}>
              {at === 'invited' ? 'Send It Again' : 'Invite Them'}
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}

/* ---------------- Work ---------------- */

/** What a job like this covers, for you to check: add a photo, see what your agent makes of it, tick it off */
export function TrackingWork({ p, padding, mark }: { p: Project; padding: Pad; mark: (s: ScopeItem, verified: boolean) => ReactNode }) {
  const done = p.scope.filter((s) => p.mine.verified?.includes(s.id)).length;
  if (!p.scope.length) return null;
  const addPhoto = (s: ScopeItem) => record(p, { by: 'you', title: `${p.mine.myPhotos?.[s.id] ? 'Replaced the photo' : 'Added a photo'}: ${s.text}` }, (x) => ({ ...x, myPhotos: { ...x.myPhotos, [s.id]: (x.myPhotos?.[s.id] ?? 0) + 1 } }));
  const removePhoto = (s: ScopeItem) => {
    record(p, { by: 'you', title: `Removed the photo: ${s.text}` }, (x) => ({ ...x, myPhotos: { ...x.myPhotos, [s.id]: 0 } }));
    // The Remove button goes with the photo, so the keyboard moves to Add Photo
    document.getElementById(`hc-po-photo-${s.id}`)?.focus();
  };
  const tick = (s: ScopeItem, on: boolean) => record(p, { by: 'you', title: `${on ? 'Checked' : 'Unchecked'}: ${s.text}` }, (x) => ({ ...x, verified: on ? [...(x.verified ?? []), s.id] : (x.verified ?? []).filter((y) => y !== s.id) }));
  return (
    <Card padding={padding} gap={3} aria-labelledby="hc-po-work">
      <div className="hc-proj-card-head">
        <h2 id="hc-po-work" className="hc-large-bold">
          Check the Work
        </h2>
        <span className="hc-small hc-muted">
          {done} of {p.scope.length} checked by you
        </span>
      </div>
      <p className="hc-small hc-muted">What a job like this usually covers. {p.pro?.name ?? 'The vendor'} can’t add photos here, so add your own and your agent looks at them.</p>
      <ol className="hc-proj-checklist">
        {p.scope.map((s, i) => {
          const ok = !!p.mine.verified?.includes(s.id);
          const photo = !!p.mine.myPhotos?.[s.id];
          const c = checkMine(p, s);
          return (
            <li key={s.id} className={ok ? 'hc-proj-item hc-proj-item--ok' : 'hc-proj-item'}>
              {mark(s, ok)}
              <div className="hc-proj-item__text">
                <p className="hc-medium-semibold">
                  {i + 1}. {s.text}
                </p>
                {photo && (
                  <>
                    <figure className="hc-proj-item__photo">
                      <ImagePlaceholder label={`Your photo: ${s.text}`} height={96} />
                    </figure>
                    <div className={`hc-pa-see hc-pa-see--${c.kind}`} role="status">
                      <p className="hc-small">
                        <Icon name={c.kind === 'look' ? 'warning' : 'agent'} size={16} />
                        <span>{c.text}</span>
                      </p>
                    </div>
                  </>
                )}
              </div>
              <div className="hc-proj-item__actions">
                <Button id={`hc-po-photo-${s.id}`} variant={photo ? 'tertiary' : 'secondary'} size="small" leadingIcon={photo ? undefined : 'plus'} onClick={() => addPhoto(s)} aria-label={`${photo ? 'Replace the photo' : 'Add a photo'}: ${s.text}`}>
                  {photo ? 'Replace Photo' : 'Add Photo'}
                </Button>
                {photo && (
                  <Button variant="tertiary" size="small" onClick={() => removePhoto(s)} aria-label={`Remove the photo: ${s.text}`}>
                    Remove
                  </Button>
                )}
                <Button variant={ok ? 'tertiary' : 'secondary'} size="small" leadingIcon={ok ? undefined : 'check'} onClick={() => tick(s, !ok)} aria-label={`${ok ? 'Undo' : 'Looks good'}: ${s.text}`}>
                  {ok ? 'Undo' : 'Looks Good'}
                </Button>
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/* ---------------- Plan ---------------- */

const FIRST = 3;
/** First, what HouseCue would have checked or put in writing for you */
const UNCHECKED = [
  { text: 'What’s your license number, and can you send your current insurance certificate?', why: 'HouseCue hasn’t checked either one.' },
  { text: 'Can you put the price and what it covers in writing?', why: 'So you both have the same thing to go back to.' },
  { text: 'What warranty do you give on the work, and can I have it in writing?', why: 'HouseCue’s guarantees don’t cover this job.' },
];
/** What to ask them yourself: your agent's questions, to copy */
export function TrackingQuestions({ p, padding, onSay }: { p: Project; padding: Pad; onSay: (message: string) => void }) {
  const [shown, setShown] = useState(FIRST);
  // They're paid directly, so nothing is released by HouseCue
  const ideas = [...UNCHECKED, ...ideasFor(p).map((x) => ({ text: x.text, why: x.why.replace('before the payment’s released', 'before you pay them') }))];
  const list = ideas.slice(0, shown);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(list.map((x) => `- ${x.text}`).join('\n'));
      onSay('Questions copied. Paste them into a text or email.');
    } catch {
      onSay('Your browser didn’t allow copying. Select the questions and copy them yourself.');
    }
  };
  return (
    <Card padding={padding} gap={3} aria-labelledby="hc-po-ask">
      <div className="hc-qa-head">
        <h2 id="hc-po-ask" className="hc-large-bold">
          Questions to Ask {p.pro?.name}
        </h2>
        {ideas.length > FIRST && (
          <Button variant="secondary" size="small" leadingIcon="agent" className="hc-qa-generate" disabled={shown >= ideas.length} aria-controls="hc-po-questions" onClick={() => setShown(shown + 4)}>
            Generate More Questions
          </Button>
        )}
      </div>
      <p className="hc-small hc-muted">What your agent would ask. It can’t send them, so copy them and ask yourself.</p>
      <ul id="hc-po-questions" className="hc-po-questions">
        {list.map((x) => (
          <li key={x.text}>
            <p className="hc-medium">{x.text}</p>
            <p className="hc-small hc-muted">{x.why}</p>
          </li>
        ))}
      </ul>
      <div>
        <Button variant="secondary" size="small" onClick={copy}>
          Copy Questions
        </Button>
      </div>
    </Card>
  );
}

/* ---------------- Activity ---------------- */

/** Nothing comes from the vendor, so what happened is yours to write down */
export function OwnUpdate({ p, padding }: { p: Project; padding: Pad }) {
  const [text, setText] = useState('');
  return (
    <Card padding={padding} gap={3}>
      <form
        className="hc-pa-add"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          record(p, { by: 'you', title: text.trim() });
          setText('');
        }}
      >
        <Input label="Add an Update" placeholder="e.g. They called to say the part is in" value={text} onValueChange={setText} />
        <Button type="submit" variant="secondary" disabled={!text.trim()}>
          Add
        </Button>
      </form>
    </Card>
  );
}

/** They're on HouseCue now, and the price isn't on hold yet */
export const joinedNext = (p: Project, hold: NextButton, addPrice: NextButton, second: NextButton) => ({
  icon: 'success' as const,
  tone: 'action' as const,
  title: `${p.pro!.name} is on HouseCue now`,
  body: (
    <>
      They passed our checks and accepted this job. {p.price ? `Hold the ${money(p.total)} on your card, and payment protection covers it from here.` : 'Add the price you agreed, then hold it on your card so payment protection covers it.'}
    </>
  ),
  main: p.price ? hold : addPrice,
  second,
});
