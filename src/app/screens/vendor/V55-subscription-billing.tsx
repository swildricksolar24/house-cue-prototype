import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Input } from '../../../components/Input/Input';
import { ListRow } from '../../../components/ListRow/ListRow';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { screenPath } from '../../prototype/journeys';
import { useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { getProPlan, ProAppMobilePage, ProAppWebPage, ProCard, ProTable, useProFrom } from './_pro-signup';
import './V55-subscription-billing.css';

type Status = { label: string; tone: StatusTone };

/**
 * V55 Subscription billing — Figma B11 masters mobile 211:44886 / web 211:44887 (section 57:4123; J2 "Account &
 * subscription" step 2, 217:13395 / 217:15167). P0, under Account → Manage subscription: V54's Billing opens it;
 * breadcrumb "Account / Manage subscription / Subscription billing" and the phone's back go to V54.
 * As drawn, the failed charge: "Your $25 charge failed on Nov 18" (error banner), Card •••• 4242 · expired 10/26 with
 * Update and "Update card and pay $25", and a Date / Item / Amount / Status table (Nov 18 Failed, Nov 4 Paid, Oct 4 $0
 * Promo). Phone: the banner with Update card, the card row with Update, the Nov 4 and Oct 4 rows.
 * Update / Update card (and pay $25) open a card form (card, expiry, CVC, as V53); paying marks Nov 18 Paid with "Card
 * updated and $25 paid", the note's "Paid by card → nothing deducted".
 * The note's other key states, not drawn (copy written to the note and V16's failed-charge state): ?state=all-paid (no
 * banner, a valid card), ?state=deducted ("$25 taken from your Nov 21 payout"; the line on V16), ?state=reverted
 * ("You're on Free for new bookings" after the 7 days).
 * Review changes: the phone's rows drop Figma's "DIY" tags (a homeowner tag); the phone's card row gets an expiry date
 * only when known; the table's Status uses pills (danger / success / info).
 */
export default function SubscriptionBilling(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const state = screenState as string;

  const [editing, setEditing] = useState(false);
  const [paid, setPaid] = useState(false);
  const [card, setCard] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [newCard, setNewCard] = useState<{ last4: string; expiry: string } | null>(null);

  const settings = `${screenPath('V24', 'pro')}${keep}`;
  const subscription = `${screenPath('V54', 'pro')}${keep}`;

  // Review change: the new pro has no failed charge, no card on file and no billing history: "You're on Free · no
  // charges yet" (or Pro, billed once they go live, if they picked it on V53), "No card on file" with Add, and "No charges
  // yet"; they used to see the Pro Demo's failed $25 charge, its expired card •••• 4242 and its billing history
  const newPro = useNewUser() === 'pro';
  const plan = getProPlan();
  const allPaid = state === 'all-paid' && !newPro;
  const deducted = state === 'deducted' && !newPro;
  const reverted = state === 'reverted' && !newPro;
  const failed = !newPro && !allPaid && !deducted && !paid;

  const cardLine = newCard
    ? `•••• ${newCard.last4} · expires ${newCard.expiry}`
    : newPro
      ? 'No card on file'
      : allPaid
        ? '•••• 4242 · expires 10/29'
        : mobile
          ? '•••• 4242 · expired'
          : '•••• 4242 · expired 10/26';

  const nov18: Status = paid
    ? { label: 'Paid', tone: 'success' }
    : deducted
      ? { label: 'From payout', tone: 'info' }
      : { label: 'Failed', tone: 'danger' };

  const ready = card.replace(/\D/g, '').length >= 12 && expiry.trim().length >= 4 && cvc.trim().length >= 3;
  const pay = () => {
    const digits = card.replace(/\D/g, '');
    setNewCard({ last4: digits.slice(-4), expiry: expiry.trim() });
    setPaid(true);
    setEditing(false);
  };

  const banner = newPro ? (
    plan === 'pro' ? (
      <Banner tone="info" title="You’re on Pro · no charges yet">
        Pro is billed monthly to your card once you go live. Nothing has been charged.
      </Banner>
    ) : (
      <Banner tone="info" title="You’re on Free · no charges yet">
        Free has no monthly charge. If you move to Pro, it’s billed to your card here.
      </Banner>
    )
  ) : paid ? (
    <Banner tone="success" title="Card updated and $25 paid">
      Nothing will be taken from your payout. Pro continues as normal.
    </Banner>
  ) : deducted ? (
    <Banner tone="info" title="$25 taken from your Nov 21 payout">
      Your card was declined on Nov 18, so we took the $25 from your payout. Update your card for next month.
    </Banner>
  ) : reverted ? (
    <Banner tone="error" title="You’re on Free for new bookings">
      No payout happened by Nov 25, so new bookings lock at 5% until the $25 is paid. Jobs already booked keep their
      rate.
    </Banner>
  ) : allPaid ? null : mobile ? (
    <Banner tone="error" title="Your $25 charge failed">
      Card declined. We’ll take it from your next payout. If no payout by Nov 25, new bookings lock at 5% until it’s paid.
    </Banner>
  ) : (
    <Banner tone="error" title="Your $25 charge failed on Nov 18">
      Card declined. We’ll deduct it from your next payout. If no payout happens by Nov 25, you revert to Free for new
      bookings until it’s paid.
    </Banner>
  );

  const owed = !paid && (failed || reverted);
  /** Review change: the new pro has no card until they add one here */
  const noCard = newPro && !newCard;
  const form = editing && (
    <ProCard title={owed ? 'Update card and pay $25' : noCard ? 'Add card' : 'Update card'}>
      <Input label="Card number" required value={card} onValueChange={setCard} autoComplete="off" />
      <div className="hc-v55-pair">
        <Input label="Expiry" required placeholder="MM/YY" value={expiry} onValueChange={setExpiry} autoComplete="off" />
        <Input label="CVC" required type="password" placeholder="•••" value={cvc} onValueChange={setCvc} autoComplete="off" />
      </div>
      <p className="hc-small hc-muted">Billed to your card, never through app stores.</p>
      <div className="hc-pro-buttons">
        <Button
          disabled={!ready}
          onClick={() => {
            if (owed) pay();
            else {
              setNewCard({ last4: card.replace(/\D/g, '').slice(-4), expiry: expiry.trim() });
              setEditing(false);
            }
          }}
        >
          {owed ? 'Pay $25' : 'Save card'}
        </Button>
        <Button variant="secondary" onClick={() => setEditing(false)}>
          Cancel
        </Button>
      </div>
    </ProCard>
  );

  const updateLink = (
    <button type="button" className="hc-v55-link hc-focus-ring" onClick={() => setEditing(true)} disabled={editing}>
      {noCard ? 'Add' : 'Update'}
    </button>
  );
  /** Review change: the new pro's billing history: none yet */
  const noCharges = <p className="hc-small hc-muted">No charges yet. Your Pro subscription charges show up here.</p>;

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage active="account" appTitle="Billing" onBack={() => navigate(subscription)}>
        <h1 className="hc-visually-hidden">Subscription billing</h1>
        {banner}
        {owed && !editing && (
          <div>
            <Button onClick={() => setEditing(true)}>Update card</Button>
          </div>
        )}
        {form}
        <div className="hc-v55-card-row">
          <div>
            <p className="hc-small hc-muted">Card</p>
            <p className="hc-medium">{cardLine}</p>
          </div>
          {updateLink}
        </div>
        {newPro ? (
          noCharges
        ) : (
          <div>
            {paid && <ListRow title="Nov 18 · Pro subscription" description="$25 · paid by card" />}
            {deducted && <ListRow title="Nov 18 · Pro subscription" description="$25 · from Nov 21 payout" />}
            <ListRow title="Nov 4 · Pro subscription" description="$25 · paid" />
            <ListRow title="Oct 4 · Pro subscription" description="$0 · first-500 promo" />
          </div>
        )}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  const rows = [
    ...(allPaid ? [] : [['Nov 18', nov18, '$25'] as const]),
    ['Nov 4', { label: 'Paid', tone: 'success' } as Status, '$25'] as const,
    ['Oct 4', { label: 'Promo', tone: 'info' } as Status, '$0'] as const,
  ];

  return (
    <ProAppWebPage
      active="account"
      title="Subscription billing"
      subtitle="Card, invoices and failed payments"
      breadcrumb={
        <ConsoleBreadcrumb
          parent="Account"
          parentTo={settings}
          trail={[{ label: 'Manage subscription', to: subscription }]}
          current="Subscription billing"
        />
      }
    >
      {banner}
      <div className="hc-v55-web__cols">
        <div className="hc-web__col hc-v55-web__col--card">
          <ProCard title="Card">
            <div className="hc-v55-card-row">
              <div>
                <p className="hc-small hc-muted">Card</p>
                <p className="hc-medium">{cardLine}</p>
              </div>
              {updateLink}
            </div>
            {owed && !editing && (
              <div className="hc-v55-card-action">
                <Button onClick={() => setEditing(true)}>Update card and pay $25</Button>
              </div>
            )}
          </ProCard>
          {form}
        </div>
        <div className="hc-web__col">
          {newPro ? (
            <ProCard title="Billing history">{noCharges}</ProCard>
          ) : (
            <ProTable
              head={['Date', 'Item', 'Amount', 'Status']}
              rows={rows.map(([date, status, amount]) => [
                <span key="d" className="hc-medium-semibold">
                  {date}
                </span>,
                'Pro subscription',
                amount,
                <StatusPill key="s" label={status.label} tone={status.tone} />,
              ])}
            />
          )}
        </div>
      </div>
    </ProAppWebPage>
  );
}
