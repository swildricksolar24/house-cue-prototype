import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AgentFab } from '../../shells/AgentFab';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { CreditsMeter } from '../../../components/CreditsMeter/CreditsMeter';
import { ListRow } from '../../../components/ListRow/ListRow';
import { MetricRow } from '../../../components/MetricRow/MetricRow';
import { Select } from '../../../components/Select/Select';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { DataTable } from '../../../components/DataTable/DataTable';
import { portfolioInvoices } from '../../data/sample';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { screenPath } from '../../prototype/journeys';
import { MobileShell } from '../../shells/MobileShell';
import { PageBackButton } from '../../shells/SetupFlow';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { EditableRow, isEmail } from './_editable-row';
import { PaymentMethodEditor, SAMPLE_CARDS, usePaymentMethod } from './_payment-method-editor';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import './C89-portfolio-billing.css';
import { setPortfolioPlan, useAddedProperties, useCompanyName, usePortfolioPlan, withoutRemoved } from '../../prototype/portfolio';
import { NEW_PEOPLE, useNewUser } from '../../prototype/newUser';
import { Card } from '../../../components/Card/Card';
import { dollarsAndCents, dollarsMaybeCents, plural } from '../../format';

/**
 * Review change: the Plan table's items are dropdowns: the plan (Portfolio monthly or yearly) and how many doors are
 * billed. Rates and totals follow the choice (prototype only; nothing is charged).
 */
const PLANS = {
  monthly: { label: 'Portfolio · monthly', base: 9.99, door: 2, period: 'mo', total: 'Monthly total' },
  yearly: { label: 'Portfolio · yearly', base: 99, door: 20, period: 'yr', total: 'Yearly total' },
} as const;
type PlanKey = keyof typeof PLANS;
const DOOR_OPTIONS = Array.from({ length: 20 }, (_, i) => ({ value: String(i + 1), label: `${i + 1} ${i === 0 ? 'door' : 'doors'}` }));

// Review change: the invoices moved to sample.ts (portfolioInvoices), shared with the Settings billing dialog
const invoices = portfolioInvoices;
type Invoice = (typeof portfolioInvoices)[number];

/** C89 Portfolio billing — Figma mobile 272:32256, web 272:33291 (J1 Landlord portfolio step 8). Billing is bought and managed on the web only (#192). */
export default function PortfolioBilling(_: ScreenProps) {
  const company = useCompanyName();
  const { device } = usePrototype();
  const flow = useFlow();
  // Review change: the new landlord (prototype/newUser.ts) has no invoices or card yet, and is billed for the doors on
  // the rentals they added
  const fresh = useNewUser() === 'landlord';
  const added = useAddedProperties();
  const ownDoors = withoutRemoved(added).reduce((t, p) => t + (parseInt(p.units, 10) || 0), 0);
  const [email, setEmail] = useState(fresh ? NEW_PEOPLE.landlord.email : 'billing@mesaverde.example');
  // Review change: the cards on file and the one charged; Edit opens the payment method editor inside the card
  const payment = usePaymentMethod(SAMPLE_CARDS);
  const { card, current } = payment;
  // Review change: opened from Settings' Portfolio billing card (?from=settings): Back returns there
  const fromSettings = useSearchParams()[0].get('from') === 'settings';
  // Review change: the plan and doors chosen in the Plan table
  // Review change: the plan is the account's (shared with Add property and the property pages, which link here to change it)
  const planKey: PlanKey = usePortfolioPlan();
  const setPlanKey = setPortfolioPlan;
  const [doors, setDoors] = useState(fresh ? ownDoors : 9);
  const plan = PLANS[planKey];
  const money = planKey === 'monthly' ? dollarsAndCents : dollarsMaybeCents;
  const doorsCost = plan.door * doors;
  const total = plan.base + doorsCost;

  const noInvoices = 'No invoices yet. Your first one comes on Dec 1.';

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'Billing', ...(fromSettings ? { onBack: () => flow.go('C34') } : {}) }} bottom={<BottomActions primaryLabel="Manage on web" onPrimary={flow.goNext} />}>
        <Banner tone="info" title="Billing is managed on the web">
          To change your plan, doors or payment method, sign in at housecue.ai on a computer. The app shows your plan and invoices (#192).
        </Banner>
        <Card>
          <h2 className="hc-large-bold">This month</h2>
          <MetricRow label="Plan" value="Portfolio" />
          <MetricRow label="Base" value="$9.99 / mo" />
          <MetricRow label="Doors" value={fresh ? `${doors} × $2.00` : '9 × $2.00'} />
          <MetricRow label="Monthly total" value={fresh ? dollarsAndCents(9.99 + 2 * doors) : '$27.99'} />
          <MetricRow label="Next charge" value="Dec 1, 2026" />
        </Card>
        <CreditsMeter size="compact" balance={fresh ? '240 credits' : '212 credits'} />
        <h2 className="hc-c89-label">Invoices</h2>
        {fresh ? (
          <p className="hc-medium hc-muted">{noInvoices}</p>
        ) : (
          <div>
            {invoices.slice(0, 2).map((i) => (
              <ListRow key={i.date} title={`${i.date} · ${i.amount}`} description={i.mobileMeta} />
            ))}
          </div>
        )}
      </MobileShell>
    );
  }

  return (
    <WebShell role="landlord" nav="account">
      <div className="hc-c89-web hc-web">
        {fromSettings && <PageBackButton label="Back to settings" onClick={() => flow.go('C34')} />}
        <header className="hc-c89-web__head">
          <div className="hc-c89-web__title">
            {/* Review change: titled Billing (was Portfolio billing) */}
            <h1 className="hc-h2">Billing</h1>
            <p className="hc-medium hc-muted">
              {company} · billed monthly · bought and managed on the web only (#192) · required from 2+ rental properties (#185)
            </p>
          </div>
          {/* Review change: no Edit payment method button in the header; the Payment card's Edit stays */}
        </header>
        <div className="hc-c89-web__stats">
          <StatTile label={plan.total} value={money(total)} meta={`${money(plan.base)} base + ${plural(doors, 'door')} × ${dollarsMaybeCents(plan.door)}`} />
          <StatTile label="Doors billed" value={String(doors)} meta={fresh ? 'From the rentals you added' : '+1 door Nov 18 · prorated daily'} />
          <StatTile label="Agent credits" value={fresh ? '240' : '212'} meta="One 240 / yr pool · 300 cap" />
          <StatTile label="Next charge" value="Dec 1" meta={fresh ? 'No payment method yet' : card} />
        </div>
        <div className="hc-web__cols">
          <div className="hc-c89-web__main">
            <h2 className="hc-large-bold">Invoices</h2>
            {fresh ? (
              <p className="hc-medium hc-muted">{noInvoices}</p>
            ) : (
            // Review change: the table now uses the shared DataTable (search, sort, a Status filter, columns
            // dragged into another order)
            <DataTable<Invoice>
              id="portfolio-invoices"
              label="invoices"
              rows={invoices}
              rowKey={(i) => i.date}
              rowClassName={() => 'hc-c89-table__row'}
              searchText={(i) => i.mobileMeta}
              wrapClassName="hc-c89-table"
              tableClassName="hc-c89-dt"
              columns={[
                // Review change: each column carries its width (its track in the row grid), so it moves with a dragged column
                { key: 'date', label: 'Date', width: 'minmax(0, 1fr)', value: (i) => i.date, render: (i) => <span className="hc-medium-semibold">{i.date}</span> },
                { key: 'doors', label: 'Doors', width: '70px', value: (i) => Number(i.doors), render: (i) => i.doors },
                { key: 'amount', label: 'Amount', width: '100px', value: (i) => i.amount, render: (i) => i.amount },
                { key: 'status', label: 'Status', width: '110px', className: 'hc-c89-col--flex', filter: true, value: () => 'Paid', render: () => <StatusPill label="Paid" tone="success" /> },
              ]}
            />
            )}
            <Banner tone="warning" title="If a payment fails">
              You get a 7-day grace period. After that the account is read-only: no new routine requests or approvals. Tenant emergencies keep working
              under each property’s emergency ceiling (#191).
            </Banner>
          </div>
          <aside className="hc-c89-web__side">
            <Card>
              <h2 id="hc-c89-plan" className="hc-large-bold">
                Plan
              </h2>
              {/* Review change: the plan as a table (item, rate, this month, total) instead of label / value rows */}
              <div className="hc-c89-table hc-c89-table--plan" role="table" aria-labelledby="hc-c89-plan">
                <div className="hc-c89-table__row hc-c89-table__row--head" role="row">
                  <span role="columnheader">Item</span>
                  <span role="columnheader">Rate</span>
                  <span role="columnheader">Cost</span>
                </div>
                {/* Review change: each item is a dropdown; rate and cost follow it */}
                <div className="hc-c89-table__row" role="row">
                  <span role="cell">
                    <Select
                      label="Plan"
                      hideLabel
                      placeholder=""
                      className="hc-c89-plan-select"
                      options={Object.entries(PLANS).map(([value, p]) => ({ value, label: p.label }))}
                      value={planKey}
                      onValueChange={(v) => setPlanKey(v as PlanKey)}
                    />
                  </span>
                  <span role="cell">
                    {money(plan.base)} / {plan.period}
                  </span>
                  <span role="cell">{money(plan.base)}</span>
                </div>
                <div className="hc-c89-table__row" role="row">
                  <span role="cell">
                    <Select
                      label="Doors"
                      hideLabel
                      placeholder=""
                      className="hc-c89-plan-select"
                      // Review change: a 0 doors option while the new landlord has added no rentals (the list starts at 1,
                      // so the field showed "1 door")
                      options={doors === 0 ? [{ value: '0', label: '0 doors' }, ...DOOR_OPTIONS] : DOOR_OPTIONS}
                      value={String(doors)}
                      onValueChange={(v) => setDoors(Number(v))}
                    />
                  </span>
                  <span role="cell">
                    {dollarsMaybeCents(plan.door)} / door / {plan.period}
                  </span>
                  <span role="cell">{money(doorsCost)}</span>
                </div>
                <div className="hc-c89-table__row hc-c89-table__row--total" role="row">
                  <span role="cell">{plan.total}</span>
                  <span role="cell" />
                  <span role="cell">{money(total)}</span>
                </div>
              </div>
              <p className="hc-small hc-muted">Includes repairs &amp; maintenance only.</p>
              <Banner tone="info" title="What counts as a door">
                Each separately leased unit is a door, so a duplex counts as 2 (#190). Adding or removing a door is prorated daily (#191). Back to one
                rental: switch to a $4.99 membership.
              </Banner>
            </Card>
            <Card>
              <h2 className="hc-large-bold">Payment</h2>
              {/* Review change: Edit opens the editor inside the card (a dropdown of cards, the email field), with Cancel
                  and Save, like Settings */}
              {fresh ? (
                <DetailRow label="Payment method" value="None yet · add one before Dec 1" />
              ) : payment.editing ? (
                <PaymentMethodEditor {...payment.editorProps} nextCharge={`${money(total)} on Dec 1`} />
              ) : (
                <DetailRow label="Payment method" value={`${card} · Expires ${current.exp}`} actionLabel="Edit" onAction={payment.edit} />
              )}
              <EditableRow kind="email" label="Billing email" display={email} value={email} validate={isEmail} onSave={setEmail} />
            </Card>
          </aside>
        </div>
      </div>
      <AgentFab size="extended" to={screenPath('C09')} className="hc-c89-fab" />
    </WebShell>
  );
}
