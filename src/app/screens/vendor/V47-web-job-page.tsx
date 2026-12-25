import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { Icon } from '../../../components/Icon/Icon';
import { Input, RequiredMark } from '../../../components/Input/Input';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { inProSetup, ProCard, ProChip, ProKeyValues } from './_pro-signup';
import { PhotoThumbs, type MediaPhoto } from '../homeowner/_media-dialogs';
import './V47-web-job-page.css';

/**
 * V47 Web job page — Figma B11 masters mobile 211:44872 / web 211:44873 (section 57:2501). P0, web (390 + 1440), no
 * app: an out-of-network pro who won a job from the web quote form opens it from a texted link, so it's signed out
 * (public top bar on web as V48; on the phone, no tab bar). Its own job, not one of the in-network pro's on V08/V11:
 * water heater repair, Thu Nov 20 · 9–11 AM, 3142 E Example St, Phoenix, $373 — the figures as drawn.
 *
 * Entry: the texted / emailed link (/pro/jobs/12). Exits: Set up payouts → V48 Web payout setup; Join and claim your
 * profile → V29 Claim your profile.
 *
 * Key states (the note): Booked (shown) · job-day statuses (On my way / Arrived / In progress / Parts needed) ·
 * completion needs 2+ photos, the checklist and the invoice · Signed off → payout once V48 is done (?state=signed-off)
 * · Link expired → a new link by email (?state=expired). "Out-of-network vendors are Free/5%; fee on job value only":
 * $321.00 after sign-off and $37.30 after 30 days is $373 less 5% of the $294 job value (the $79 trip fee excluded),
 * the same math as V10 / V48.
 *
 * Web: "Your HouseCue job · water heater repair", "Secure single-use link · no app needed", the next status as the
 * header button; Job card (When / Where / On site / Scope / Price), Messages with the composer, Status chips, Get paid
 * and Join HouseCue. Phone: "No app needed" banner, When / Where / On site, the three steps, Messages (2), the next
 * status as the bottom button. Once In progress the Complete step opens (photos, checklist, invoice → Submit for
 * sign-off); Submit shows "Sent for sign-off".
 *
 * Review changes: the phone's back arrow is dropped (it opens from a text, there's nothing to go back to, as V48);
 * the header / bottom button moves through the statuses (Figma draws only "On my way"); "Messages (2)" needs a second
 * message, so a HouseCue booking message comes before the homeowner's "See you Thursday!"; the completion step,
 * checklist items, Parts needed, signed-off and expired copy are written here (no frames drawn).
 */

type Status = 'booked' | 'on-the-way' | 'arrived' | 'in-progress' | 'parts' | 'submitted';

const JOB = {
  title: 'water heater repair',
  when: 'Thu, Nov 20 · 9–11 AM',
  where: '3142 E Example St, Phoenix',
  onSite: 'Homeowner',
  scope: 'Replace element and thermostat',
  price: '$373',
};

const CHECKLIST = ['Power off and tank drained', 'Element and thermostat replaced', 'Tank refilled, no leaks, hot water tested'];

const CHIPS: { status: Status; label: string }[] = [
  { status: 'on-the-way', label: 'On my way' },
  { status: 'arrived', label: 'Arrived' },
  { status: 'in-progress', label: 'In progress' },
  { status: 'parts', label: 'Parts needed' },
];

/** The next status the main button moves to */
const NEXT: Partial<Record<Status, { to: Status; label: string }>> = {
  booked: { to: 'on-the-way', label: 'On my way' },
  'on-the-way': { to: 'arrived', label: 'Arrived' },
  arrived: { to: 'in-progress', label: 'Start the job' },
  parts: { to: 'in-progress', label: 'Back in progress' },
};

const STATUS_BANNER: Partial<Record<Status, { tone: 'info' | 'warning'; title: string; body: string }>> = {
  'on-the-way': { tone: 'info', title: 'On my way', body: 'We told the homeowner you’re on your way.' },
  arrived: { tone: 'info', title: 'Arrived', body: 'We told the homeowner you’re here.' },
  parts: {
    tone: 'warning',
    title: 'Parts needed',
    body: 'We told the homeowner. Message them when you’ll be back.',
  },
};

type Message = { from: string; text: string };

// Review change: a new pro who isn't live yet has no booked job, so the texted job link opens an empty signed-out page
// ("No job here yet", the same layout as the expired link) instead of the demo water heater repair job
export default function V47WebJobPageScreen(props: ScreenProps) {
  return inProSetup() ? <NoJobYet /> : <V47WebJobPage {...props} />;
}

function NoJobYet() {
  const { device } = usePrototype();
  const body = (
    <div className="hc-v47-stack">
      <StateBlock
        title="No job here yet"
        body="When a homeowner books you through HouseCue, we text you a link that opens the job here. No app needed."
      />
    </div>
  );
  return device === 'mobile' ? (
    <MobileShell header={{ title: 'Your HouseCue job', showBack: false }}>{body}</MobileShell>
  ) : (
    <WebShell layout="marketing" width="narrow">
      <h1 className="hc-h3">Your HouseCue job</h1>
      {body}
    </WebShell>
  );
}

function V47WebJobPage(_props: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const mobile = device === 'mobile';
  const state = screenState as string;
  const signedOff = state === 'signed-off';
  const expired = state === 'expired';

  const [status, setStatus] = useState<Status>(signedOff ? 'submitted' : 'booked');
  // Review change: the photos are a list, so each can be removed until the work is sent (was only a count)
  const [photoList, setPhotoList] = useState<MediaPhoto[]>(() => (signedOff ? [1, 2].map((n) => ({ id: `p${n}`, name: `Photo ${n}` })) : []));
  const photos = photoList.length;
  const nextPhoto = useRef(signedOff ? 2 : 0);
  const addPhoto = () => {
    nextPhoto.current += 1;
    setPhotoList((l) => [...l, { id: `p${nextPhoto.current}`, name: `Photo ${nextPhoto.current}` }]);
  };
  const [checked, setChecked] = useState<boolean[]>(CHECKLIST.map(() => signedOff));
  const [invoice, setInvoice] = useState('373.00');
  const [messages, setMessages] = useState<Message[]>([
    { from: 'HouseCue', text: `You’re booked: ${JOB.when}.` },
    { from: 'Homeowner', text: 'See you Thursday!' },
  ]);
  const [draft, setDraft] = useState('');
  const [showMessages, setShowMessages] = useState(false);
  const [linkSent, setLinkSent] = useState(false);

  const payouts = () => {
    navigate(screenPath('V48', 'pro'));
  };

  /* ---------------- Link expired: a new link by email ---------------- */
  if (expired) {
    const body = (
      <div className="hc-v47-stack">
        {linkSent ? (
          <Banner tone="success" title="New link sent">
            Check your email for a new link to this job. It works once.
          </Banner>
        ) : (
          <StateBlock
            kind="error"
            icon="information"
            title="This link has expired"
            body="Job links work once, for your security. We’ll email you a new one."
            actionLabel="Email me a new link"
            onAction={() => setLinkSent(true)}
          />
        )}
      </div>
    );
    return mobile ? (
      <MobileShell header={{ title: 'Your HouseCue job', showBack: false }}>{body}</MobileShell>
    ) : (
      <WebShell layout="marketing" width="narrow">
        <h1 className="hc-h3">Your HouseCue job</h1>
        {body}
      </WebShell>
    );
  }

  const inProgress = status === 'in-progress';
  const submitted = status === 'submitted';
  const complete = photos >= 2 && checked.every(Boolean) && Number(invoice.replace(/[^0-9.]/g, '')) > 0;
  const next = NEXT[status];
  const statusBanner = STATUS_BANNER[status];

  const send = () => {
    if (!draft.trim()) return;
    setMessages((m) => [...m, { from: 'You', text: draft.trim() }]);
    setDraft('');
  };

  const submit = () => {
    if (complete) setStatus('submitted');
  };

  /* ---------------- Pieces ---------------- */
  const banners = (
    <>
      {signedOff && (
        <Banner tone="success" title="Signed off">
          The homeowner signed off on the job. Set up payouts to receive $321.00 now and $37.30 after 30 days.
        </Banner>
      )}
      {submitted && !signedOff && (
        <Banner tone="success" title="Sent for sign-off">
          We sent your photos, checklist and invoice to the homeowner. Set up payouts now so you’re paid after sign-off.
        </Banner>
      )}
      {statusBanner && (
        <Banner tone={statusBanner.tone} title={statusBanner.title}>
          {statusBanner.body}
        </Banner>
      )}
    </>
  );

  const messageList = (
    <ul className="hc-v47-messages" aria-label="Messages">
      {messages.map((m, i) => (
        <li key={i} className={`hc-v47-message${m.from === 'You' ? ' is-mine' : ''}`}>
          <span className="hc-small hc-muted">{m.from}</span>
          <span className="hc-medium">{m.text}</span>
        </li>
      ))}
    </ul>
  );

  const composer = (
    <div className="hc-v47-composer">
      <Input label="Message" placeholder="Write a message" value={draft} onValueChange={setDraft} />
      <Button variant="secondary" onClick={send} disabled={!draft.trim()}>
        Send
      </Button>
    </div>
  );

  const completion = (
    <div className="hc-v47-stack">
      <div className="hc-v47-group">
        <h3 className="hc-medium-semibold">
          Photos
          <RequiredMark />
        </h3>
        {!submitted && <p className="hc-small hc-muted">Add at least 2 photos of the finished work.</p>}
        <PhotoThumbs
          photos={photoList}
          label="Photos of the finished work"
          onRemove={submitted ? undefined : (id) => setPhotoList((l) => l.filter((p) => p.id !== id))}
          add={
            !submitted && photos < 6 ? (
              <button type="button" className="hc-v47-add-photo" onClick={addPhoto}>
                + Add photo
              </button>
            ) : undefined
          }
        />
      </div>
      <div className="hc-v47-group">
        <h3 className="hc-medium-semibold">
          Checklist
          <RequiredMark />
        </h3>
        {CHECKLIST.map((item, i) => (
          <Checkbox
            key={item}
            label={item}
            checked={checked[i]}
            disabled={submitted}
            onChange={() => setChecked((c) => c.map((v, j) => (j === i ? !v : v)))}
          />
        ))}
      </div>
      <div className="hc-v47-group">
        <h3 className="hc-medium-semibold">Invoice</h3>
        <Input label="Invoice total ($)" required value={invoice} onValueChange={setInvoice} disabled={submitted} />
        {!submitted && (
          <p className="hc-small hc-muted">The quoted price was {JOB.price}. Changes need the homeowner’s OK.</p>
        )}
      </div>
    </div>
  );

  const getPaid = (
    <ProCard title="Get paid">
      <p className="hc-medium">
        Set up payouts to receive $321.00 after sign-off and $37.30 after 30 days (5% fee on job value).
      </p>
      <div>
        <Button variant={signedOff || submitted ? 'primary' : 'secondary'} onClick={payouts}>
          Set up payouts
        </Button>
      </div>
    </ProCard>
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    const steps: { label: string; done: boolean; current: boolean }[] = [
      { label: 'On my way', done: status !== 'booked', current: status === 'booked' },
      {
        label: 'Arrived',
        done: ['arrived', 'in-progress', 'parts', 'submitted'].includes(status),
        current: status === 'on-the-way',
      },
      {
        label: 'Complete: photos, checklist, invoice',
        done: submitted,
        current: ['arrived', 'in-progress', 'parts'].includes(status),
      },
    ];
    let bottom;
    if (inProgress) {
      bottom = (
        <BottomActions
          primaryLabel="Submit for sign-off"
          onPrimary={submit}
          primaryDisabled={!complete}
          secondaryLabel="Parts needed"
          onSecondary={() => setStatus('parts')}
        />
      );
    } else if (next) {
      bottom = <BottomActions primaryLabel={next.label} onPrimary={() => setStatus(next.to)} />;
    } else {
      bottom = <BottomActions primaryLabel="Set up payouts" onPrimary={payouts} />;
    }
    return (
      <MobileShell header={{ title: 'Your HouseCue job', showBack: false }} bottom={bottom}>
        {!submitted && (
          <Banner tone="info" title="No app needed">
            Do the whole job from this page.
          </Banner>
        )}
        {banners}
        <ProKeyValues
          rows={[
            { key: 'When', value: JOB.when },
            { key: 'Where', value: JOB.where },
            { key: 'On site', value: JOB.onSite },
          ]}
        />
        <ol className="hc-v47-steps" aria-label="Job steps">
          {steps.map((s) => (
            <li key={s.label} className={`hc-v47-step${s.done ? ' is-done' : ''}${s.current ? ' is-current' : ''}`}>
              <span className="hc-v47-step__dot" aria-hidden="true">
                {s.done && <Icon name="check" size={16} />}
              </span>
              <span className="hc-medium">{s.label}</span>
            </li>
          ))}
        </ol>
        {(inProgress || submitted) && completion}
        {submitted && getPaid}
        <button
          type="button"
          className="hc-v47-link"
          aria-expanded={showMessages}
          onClick={() => setShowMessages((v) => !v)}
        >
          Messages ({messages.length})
        </button>
        {showMessages && (
          <div className="hc-v47-stack">
            {messageList}
            {composer}
          </div>
        )}
      </MobileShell>
    );
  }

  /* ---------------- Web ---------------- */
  let headerAction = null;
  if (next) headerAction = <Button onClick={() => setStatus(next.to)}>{next.label}</Button>;
  else if (inProgress)
    headerAction = (
      <Button onClick={submit} disabled={!complete} title={complete ? undefined : 'Add 2 photos, the checklist and the invoice'}>
        Submit for sign-off
      </Button>
    );
  else headerAction = <Button onClick={payouts}>Set up payouts</Button>;

  return (
    <WebShell layout="marketing" width="full">
      <div className="hc-v47-web hc-web">
        <header className="hc-v47-web__head">
          <div>
            <h1 className="hc-h3">Your HouseCue job · {JOB.title}</h1>
            <p className="hc-medium hc-muted">Secure single-use link · no app needed</p>
          </div>
          {headerAction}
        </header>
        {banners}
        <div className="hc-v47-web__cols hc-web__cols">
          <div className="hc-v47-web__col hc-web__col">
            <ProCard title="Job">
              <ProKeyValues
                rows={[
                  { key: 'When', value: JOB.when },
                  { key: 'Where', value: JOB.where },
                  { key: 'On site', value: JOB.onSite },
                  { key: 'Scope', value: JOB.scope },
                  { key: 'Price', value: JOB.price },
                ]}
              />
            </ProCard>
            {(inProgress || submitted) && (
              <ProCard title="Complete the job">
                {completion}
                {inProgress && (
                  <div className="hc-pro-buttons">
                    <Button onClick={submit} disabled={!complete}>
                      Submit for sign-off
                    </Button>
                  </div>
                )}
              </ProCard>
            )}
            <ProCard title="Messages">
              {messageList}
              {composer}
            </ProCard>
          </div>
          <div className="hc-v47-web__col hc-web__col">
            <ProCard title="Status">
              <div className="hc-pro-chips" role="group" aria-label="Job status">
                {CHIPS.map((c) => (
                  <ProChip
                    key={c.status}
                    label={c.label}
                    selected={status === c.status}
                    onClick={submitted ? undefined : () => setStatus(c.status)}
                  />
                ))}
              </div>
            </ProCard>
            {getPaid}
            <ProCard title="Join HouseCue">
              <p className="hc-medium">Pro is $25/month with a 2.5% fee.</p>
              <Link className="hc-v47-link" to={screenPath('V29', 'pro')}>
                Join and claim your profile
              </Link>
            </ProCard>
          </div>
        </div>
      </div>
    </WebShell>
  );
}
