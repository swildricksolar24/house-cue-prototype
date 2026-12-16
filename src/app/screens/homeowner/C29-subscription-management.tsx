import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AgentFab } from '../../shells/AgentFab';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { CreditsMeter } from '../../../components/CreditsMeter/CreditsMeter';
import { DataTable } from '../../../components/DataTable/DataTable';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Select } from '../../../components/Select/Select';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { accountHomes, currentHome, homeowner } from '../../data/sample';
import { useFlow } from '../../prototype/flow';
import { getNewHome, newHomeowner, useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { screenPath } from '../../prototype/journeys';
import { MobileShell } from '../../shells/MobileShell';
import { PageBackButton } from '../../shells/SetupFlow';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { EditableRow, isEmail } from './_editable-row';
import { HOMEOWNER_CARDS, PaymentMethodEditor, usePaymentMethod } from './_payment-method-editor';
import { Card } from '../../../components/Card/Card';
import { dollarsMaybeCents } from '../../format';
import './C29-subscription-management.css';
// Review change: the combined Billing page uses the landlord Billing page's layout and tables (hc-c89-*)
import './C89-portfolio-billing.css';

/**
 * Review change: membership is per home, so the Plan table has a row per home you own, each with its plan dropdown.
 * Prices from C28 Membership plans ($4.99 a month or $49 a year per home; Free is $0). Caregiver homes aren't billed
 * to you.
 */
const PLANS = {
  annual: { label: 'Member · annual', price: 49, period: 'yr', perYear: 49 },
  monthly: { label: 'Member · monthly', price: 4.99, period: 'mo', perYear: 4.99 * 12 },
  free: { label: 'Free', price: 0, period: '', perYear: 0 },
} as const;
type PlanKey = keyof typeof PLANS;
const OWNED = accountHomes.filter((h) => h.meta.startsWith('Owner'));
const START: Record<string, PlanKey> = Object.fromEntries(OWNED.map((h) => [h.id, h.meta.includes('Member') ? 'annual' : 'free']));

/** Payment history: membership, credit packs and job payments (from C29's invoices and C30's history; invented) */
type Payment = { date: string; item: string; amount: string; status: string; tone: StatusTone };
const HISTORY: Payment[] = [
  { date: 'Nov 13, 2026', item: 'AC repair · held until sign-off', amount: '$374', status: 'Hold', tone: 'warning' },
  { date: 'Mar 15, 2026', item: 'Membership, annual · 2218 W Palm Ln', amount: '$49.00', status: 'Paid', tone: 'success' },
  { date: 'Mar 12, 2026', item: 'Pool pump holdback', amount: '$32', status: 'Released', tone: 'info' },
  { date: 'Feb 10, 2026', item: 'Pool pump repair', amount: '$288', status: 'Paid', tone: 'success' },
  { date: 'Jan 8, 2026', item: 'Credit pack · 40 credits', amount: '$9.99', status: 'Paid', tone: 'success' },
];

/**
 * C29 Subscription management — Figma mobile 218:19402, web 218:20578 (J1 Membership & credits step 2).
 * Review change: now the homeowner's single **Billing** page, matching the landlord's (C89): this year at a glance,
 * the plan per home (dropdowns), payment (cards on file with the same editor, billing email), payment history, credits,
 * savings and Cancel membership. Settings' Billing card opens it (?from=settings adds Back to settings).
 * "Cancel membership" continues to C54 (choose the 10 items that stay active on Free).
 */
export default function SubscriptionManagement(props: ScreenProps) {
  return useNewUser() === 'homeowner' ? <NewOwnerBilling /> : <MemberBilling {...props} />;
}

/**
 * Review change: the new homeowner's Billing (prototype/newUser.ts): one home on the Free plan, no payment method, no
 * payments yet and the free plan's 20 credits a month. Become a member opens Membership plans (C28); Add a payment
 * method opens Payments (C30).
 */
function NewOwnerBilling() {
  const { device } = usePrototype();
  const flow = useFlow();
  // Review change: also from the homeowner's Account page (?from=account), where Billing lives now
  const fromParam = useSearchParams()[0].get('from');
  const fromSettings = fromParam === 'settings' || fromParam === 'account';
  const person = newHomeowner();
  const [email, setEmail] = useState(person.email);
  const home = getNewHome();
  const back = () => flow.go('C34');
  const credits = <CreditsMeter plan="free" balance="20 credits" level={1} onAction={() => flow.go('C28')} />;

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'Billing', ...(fromSettings ? { onBack: back } : {}) }} tab="account">
        <DetailRow label="Home" value={home?.address ?? ''} />
        <DetailRow label="Plan" value="Free · $0" actionLabel="Become a member" onAction={() => flow.go('C28')} />
        <DetailRow label="Payment method" value="None yet" actionLabel="Add" onAction={() => flow.go('C30')} />
        <CreditsMeter size="compact" plan="free" balance="20 · usage in C50" onAction={() => flow.go('C50')} />
        <p className="hc-medium hc-muted">No payments yet. Holds, charges and receipts show up here after your first booking.</p>
      </MobileShell>
    );
  }

  return (
    <WebShell nav="account">
      <div className="hc-c89-web hc-web">
        {fromSettings && <PageBackButton label={fromParam === 'account' ? 'Back to account' : 'Back to settings'} onClick={back} />}
        <header className="hc-c89-web__head">
          <div className="hc-c89-web__title">
            <h1 className="hc-h2">Billing</h1>
            <p className="hc-medium hc-muted">
              {person.firstName} {person.lastName} · membership is per home · billed on the web
            </p>
          </div>
        </header>
        <div className="hc-c89-web__stats">
          <StatTile label="Yearly total" value="$0" meta="0 member homes · Free is $0" />
          <StatTile label="Homes" value="0 of 1" meta="Member homes you own" />
          <StatTile label="Agent credits" value="20" meta="20 a month on the Free plan" />
          <StatTile label="Next charge" value="None" meta="No payment method yet" />
        </div>
        <div className="hc-web__cols">
          <div className="hc-c89-web__main">
            <h2 className="hc-large-bold">Payment history</h2>
            <p className="hc-medium hc-muted">No payments yet. Holds, charges and receipts show up here after your first booking.</p>
          </div>
          <aside className="hc-c89-web__side">
            <Card>
              <h2 className="hc-large-bold">Plan</h2>
              <DetailRow label={home ? `${home.address} · ${home.city}` : 'Your home'} value="Free · $0" actionLabel="Become a member" onAction={() => flow.go('C28')} />
              <p className="hc-small hc-muted">Membership is per home: $4.99 a month or $49 a year (save 18%).</p>
            </Card>
            <Card>
              <h2 className="hc-large-bold">Payment</h2>
              <DetailRow label="Payment method" value="None yet" actionLabel="Add" onAction={() => flow.go('C30')} />
              <EditableRow kind="email" label="Billing email" display={email} value={email} validate={isEmail} onSave={setEmail} />
            </Card>
            <Card>
              <h2 className="hc-large-bold">Agent credits</h2>
              {credits}
            </Card>
          </aside>
        </div>
      </div>
      <AgentFab size="extended" to={screenPath('C09')} className="hc-c89-fab" />
    </WebShell>
  );
}

function MemberBilling(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  // Review change: also from the homeowner's Account page (?from=account), where Billing lives now
  const fromParam = useSearchParams()[0].get('from');
  const fromSettings = fromParam === 'settings' || fromParam === 'account';
  const [plans, setPlans] = useState<Record<string, PlanKey>>(START);
  const payment = usePaymentMethod(HOMEOWNER_CARDS);
  const { card, current } = payment;
  const [email, setEmail] = useState(homeowner.email);
  const perYear = OWNED.reduce((sum, h) => sum + PLANS[plans[h.id]].perYear, 0);
  const members = OWNED.filter((h) => plans[h.id] !== 'free').length;
  const back = () => flow.go('C34');

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'Billing', ...(fromSettings ? { onBack: back } : {}) }} tab="account">
        {/* Review change: the new homeowner's own address (was always the demo's 2218 W Palm Ln) */}
        <DetailRow label="Home" value={getNewHome()?.address ?? currentHome.address} />
        <DetailRow label="Plan" value="Member · annual · $49" actionLabel="Edit" onAction={() => flow.go('C28')} />
        <DetailRow label="Renews" value="Mar 15, 2027" />
        <DetailRow label="Billed to" value={`${card} (web checkout)`} actionLabel="Edit" onAction={() => flow.go('C30')} />
        <CreditsMeter size="compact" balance="180 · usage and packs in C50" onAction={() => flow.go('C50')} />
        <Card className="hc-c29-card--saved" gap={1}>
          <p className="hc-medium-semibold">Saved this year: $86</p>
          <p className="hc-small hc-muted">From 1 warranty claim filed for you</p>
        </Card>
        <button type="button" className="hc-c29-cancel" onClick={() => flow.go('C54')}>
          Cancel membership
        </button>
      </MobileShell>
    );
  }

  return (
    <WebShell nav="account">
      <div className="hc-c89-web hc-web">
        {fromSettings && <PageBackButton label={fromParam === 'account' ? 'Back to account' : 'Back to settings'} onClick={back} />}
        <header className="hc-c89-web__head">
          <div className="hc-c89-web__title">
            <h1 className="hc-h2">Billing</h1>
            <p className="hc-medium hc-muted">
              {homeowner.firstName} {homeowner.lastName} · membership is per home · billed on the web
            </p>
          </div>
        </header>
        <div className="hc-c89-web__stats">
          <StatTile label="Yearly total" value={dollarsMaybeCents(Math.round(perYear * 100) / 100)} meta={`${members} member ${members === 1 ? 'home' : 'homes'} · Free is $0`} />
          <StatTile label="Homes" value={`${members} of ${OWNED.length}`} meta="Member homes you own" />
          <StatTile label="Agent credits" value="180" meta="240 / yr per member home" />
          <StatTile label="Next charge" value="Mar 15" meta={card} />
        </div>
        <div className="hc-web__cols">
          <div className="hc-c89-web__main">
            <h2 className="hc-large-bold">Payment history</h2>
            {/* Review change: through the shared DataTable (a real table now, styled like the C89 rows in the screen CSS):
                search, sort by any column, filter (Status) and drag columns into another order */}
            <DataTable<Payment>
              id="billing-history"
              label="payments"
              rows={HISTORY}
              rowKey={(h) => h.date + h.item}
              wrapClassName="hc-c29-history"
              tableClassName="hc-c29-history-table"
              columns={[
                { key: 'date', label: 'Date', className: 'hc-c29-history__date', value: (h) => h.date, render: (h) => <span className="hc-medium-semibold">{h.date}</span> },
                { key: 'item', label: 'Item', value: (h) => h.item, render: (h) => h.item },
                { key: 'amount', label: 'Amount', className: 'hc-c29-history__amount', value: (h) => h.amount, render: (h) => h.amount },
                { key: 'status', label: 'Status', className: 'hc-c29-history__status', filter: true, value: (h) => h.status, render: (h) => <StatusPill label={h.status} tone={h.tone} /> },
              ]}
            />
            <Banner tone="success" title="Saved this year: $86">
              From 1 warranty claim filed for you. If an annual membership saves you less than $49, you get the difference back.
            </Banner>
            <Card className="hc-c29-cancel-card">
              <h2 className="hc-large-bold">Cancel membership</h2>
              <p className="hc-small hc-muted">
                You keep member features until Mar 15, 2027. After that, household access for Jennifer and George ends, and only 10 items stay active.
              </p>
              <Button variant="secondary" onClick={() => flow.go('C54')}>
                Cancel membership
              </Button>
            </Card>
          </div>
          <aside className="hc-c89-web__side">
            <Card>
              <h2 id="hc-c29-plan" className="hc-large-bold">
                Plan
              </h2>
              <div className="hc-c89-table hc-c89-table--plan hc-c29-plan" role="table" aria-labelledby="hc-c29-plan">
                <div className="hc-c89-table__row hc-c89-table__row--head" role="row">
                  <span role="columnheader">Home</span>
                  <span role="columnheader">Plan</span>
                  <span role="columnheader">Cost</span>
                </div>
                {OWNED.map((h) => {
                  const p = PLANS[plans[h.id]];
                  return (
                    <div key={h.id} className="hc-c89-table__row" role="row">
                      <span role="cell">
                        {h.address}
                        <span className="hc-small hc-muted hc-c29-city"> · {h.city}</span>
                      </span>
                      <span role="cell">
                        <Select
                          label={`Plan for ${h.address}`}
                          hideLabel
                          placeholder=""
                          className="hc-c89-plan-select"
                          options={Object.entries(PLANS).map(([value, x]) => ({ value, label: x.label }))}
                          value={plans[h.id]}
                          onValueChange={(v) => setPlans((all) => ({ ...all, [h.id]: v as PlanKey }))}
                        />
                      </span>
                      <span role="cell">{p.price ? `${dollarsMaybeCents(p.price)} / ${p.period}` : '$0'}</span>
                    </div>
                  );
                })}
                <div className="hc-c89-table__row hc-c89-table__row--total" role="row">
                  <span role="cell">Yearly total</span>
                  <span role="cell" />
                  <span role="cell">{dollarsMaybeCents(Math.round(perYear * 100) / 100)}</span>
                </div>
              </div>
              <p className="hc-small hc-muted">Membership is per home: $4.99 a month or $49 a year (save 18%). Homes you help care for are billed to their owner.</p>
            </Card>
            <Card>
              <h2 className="hc-large-bold">Payment</h2>
              {payment.editing ? (
                <PaymentMethodEditor {...payment.editorProps} nextCharge="$49 on Mar 15" />
              ) : (
                <DetailRow label="Payment method" value={`${card} · Expires ${current.exp}`} actionLabel="Edit" onAction={payment.edit} />
              )}
              <EditableRow kind="email" label="Billing email" display={email} value={email} validate={isEmail} onSave={setEmail} />
            </Card>
            <Card>
              <h2 className="hc-large-bold">Agent credits</h2>
              <CreditsMeter balance="180 credits" level={0.34} onAction={() => flow.go('C50')} />
            </Card>
          </aside>
        </div>
      </div>
      <AgentFab size="extended" to={screenPath('C09')} className="hc-c89-fab" />
    </WebShell>
  );
}
