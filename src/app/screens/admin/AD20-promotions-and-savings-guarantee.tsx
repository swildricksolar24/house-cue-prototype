import { Fragment, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Input } from '../../../components/Input/Input';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import type { ScreenProps } from '../registry';
import { AdminPage, useAdminCrumb } from './_admin';
import './AD20-promotions-and-savings-guarantee.css';

/** The annual membership fee: Member · annual is $49 a year (C28, C29); the guarantee refunds it */
const FEE = 49;

type Fact = [string, string];

/* ---------------- Savings guarantee claims ---------------- */

type Claim = {
  id: string;
  member: string;
  /** The muted line under Member */
  meta: string;
  termEnd: string;
  /** What HouseCue counted as saved during the year: warranty claims, fair-price savings, rebates */
  warranty: number;
  fairPrice: number;
  rebates: number;
  /** Already decided before today (the rest come from what the admin does) */
  done?: 'refunded' | 'rejected';
};

const CLAIMS: Claim[] = [
  { id: 'gc-1', member: 'Homeowner', meta: 'Annual · Phoenix 85016', termEnd: 'Mar 2, 2028', warranty: 22, fairPrice: 14, rebates: 0 },
  { id: 'gc-2', member: 'Homeowner', meta: 'Annual · Tucson 85719', termEnd: 'Mar 9, 2028', warranty: 0, fairPrice: 12, rebates: 0 },
  { id: 'gc-3', member: 'Homeowner', meta: 'Annual · Phoenix 85018', termEnd: 'Mar 1, 2028', warranty: 40, fairPrice: 15, rebates: 6 },
  { id: 'gc-4', member: 'Homeowner', meta: 'Annual · Tucson 85750', termEnd: 'Mar 4, 2028', warranty: 0, fairPrice: 0, rebates: 0 },
  { id: 'gc-5', member: 'Landlord', meta: 'Annual · Phoenix 85008 · 1 of 3 homes', termEnd: 'Mar 1, 2028', warranty: 18, fairPrice: 10, rebates: 0, done: 'refunded' },
];

const saved = (c: Claim) => c.warranty + c.fairPrice + c.rebates;
const eligible = (c: Claim) => saved(c) < FEE;

/* ---------------- Promotions ---------------- */

type PromoStatus = 'Live' | 'Scheduled' | 'Paused' | 'Ended';
type Promo = {
  id: string;
  code: string;
  discount: string;
  dates: string;
  kind: 'Code' | 'Credits' | 'Campaign';
  who: string;
  redeemed: number;
  status: PromoStatus;
  /** What a paused promotion goes back to on Resume */
  was?: PromoStatus;
};

const PROMOS: Promo[] = [
  { id: 'p1', code: 'HOMEFIRST', discount: 'First month free', dates: 'Jan 1 – Dec 31, 2026', kind: 'Code', who: 'New members · monthly ($4.99)', redeemed: 412, status: 'Live' },
  { id: 'p2', code: 'ANNUAL10', discount: '$10 off the first year ($39)', dates: 'Oct 1 – Dec 31, 2026', kind: 'Code', who: 'New members · annual', redeemed: 88, status: 'Live' },
  { id: 'p3', code: 'HOLIDAY26', discount: '10 free credits', dates: 'Dec 1 – Dec 31, 2026', kind: 'Credits', who: 'All homeowners', redeemed: 0, status: 'Scheduled' },
  { id: 'p4', code: 'TUCSONHOA', discount: '2 months free', dates: 'Nov 1, 2026 – Jan 31, 2027', kind: 'Campaign', who: 'Tucson HOA partners · monthly', redeemed: 31, status: 'Paused' },
  { id: 'p5', code: 'MONSOON', discount: '10 free credits', dates: 'Jul 1 – Sep 30, 2026', kind: 'Campaign', who: 'Members in Phoenix and Tucson', redeemed: 1204, status: 'Ended' },
];

const PROMO_TONE: Record<PromoStatus, StatusTone> = { Live: 'success', Scheduled: 'info', Paused: 'warning', Ended: 'neutral' };

/* ---------------- This visit's changes (session storage, so they survive a trip to another page) ---------------- */

type Saved = { claims: Record<string, 'refunded' | 'rejected'>; promos: Promo[] | null };
const KEY = 'hc-admin-ad20';
const signal = createSignal();
const read = (): Saved => loadJson<Saved>('session', KEY, { claims: {}, promos: null });
const write = (next: Saved) => {
  saveJson('session', KEY, next);
  signal.emit();
};

type Form = { code: string; discount: string; dates: string };
const BLANK: Form = { code: '', discount: '', dates: '' };
type Tab = 'guarantee' | 'promotions';

/**
 * AD20 Promotions and savings guarantee — Figma web 215:3502 (J4 Admin, Money). The savings guarantee is HouseCue's
 * promise to annual members ($49 a year, C28 / C29): save at least the fee in a year or get it back. At the end of the
 * term a member who saved less claims; an admin approves the $49 refund or rejects it. Promotions are the codes,
 * credits and campaigns.
 * Review change: nav Money is highlighted (Figma's instance still highlights Platform), as the page sits under Money.
 * Review change (redesign for the ~726px content column): Figma draws the claims table with the open claim's card under
 * it and, in a 440px column beside them, the New promotion form and the note. Here two underline tabs split the page,
 * "Savings guarantee · n" (claims to review) and "Promotions · n" (promotions not ended), under three tiles that count
 * claims to review, refunds approved and promotions live.
 * - Savings guarantee: Figma's table (Member, Saved, Term end, Status) with a muted line under Member (plan and ZIP).
 *   A claim opens under its own row with Figma's card content ("Claim · saved $36 of $49", warranty claims paid,
 *   fair-price savings, rebates and deals, then Approve $49 refund and Reject); the first claim starts open as Figma
 *   draws. Figma's note "First guarantee claims cannot arrive before March 2028." moves under this table.
 * - Status is worked out from the savings: under $49 is To review, $49 or more is Not eligible (no buttons, a line
 *   says why). Approve → Refunded; Reject asks first (a destructive action) → Rejected. Each shows a banner, the
 *   tiles and the tab count go down, and a decided claim keeps its row with an Undo.
 * - Two claims are added to Figma's three so the counts mean something: one with nothing saved, and a landlord's claim
 *   already refunded.
 * - Promotions has no frame beyond the form: a table of the promotions (code with its kind and discount under it,
 *   dates, redeemed, status). A promotion opens under its row with who can use it and Edit, Pause / Resume and End
 *   (End asks first and can't be undone).
 * - New promotion (Figma's form: Code, Discount, Dates, Create) sits under the promotions table; the header button
 *   New promotion opens the tab and puts the cursor in Code. It starts blank (Admin Demo fills Figma's SPRING27, First
 *   month free, Mar 1 – Mar 31, 2027); Create checks every field is filled and the code isn't taken, then adds the
 *   promotion as Scheduled. Edit loads a promotion into the same form (Save changes, Cancel).
 * Review change: Figma's claims end in March 2028 while the console's today is Nov 18, 2026; they're kept as drawn
 * (Figma's note says the first claims arrive from March 2028).
 */
export default function PromotionsAndSavingsGuarantee(_: ScreenProps) {
  const [params] = useSearchParams();
  signal.useChanges();
  const store = read();
  const [tab, setTab] = useState<Tab>(params.get('tab') === 'promotions' ? 'promotions' : 'guarantee');
  const [openClaim, setOpenClaim] = useState<string | null>(CLAIMS[0].id);
  const [openPromo, setOpenPromo] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [form, setForm] = useState<Form>(BLANK);
  const [editing, setEditing] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  const claims = CLAIMS.map((c) => ({ ...c, done: store.claims[c.id] ?? c.done }));
  const promos = store.promos ?? PROMOS;
  const toReview = claims.filter((c) => !c.done && eligible(c));
  const refunded = claims.filter((c) => c.done === 'refunded');
  const live = promos.filter((p) => p.status === 'Live').length;
  const notEnded = promos.filter((p) => p.status !== 'Ended').length;
  const paused = promos.filter((p) => p.status === 'Paused').length;
  const scheduled = promos.filter((p) => p.status === 'Scheduled').length;

  useDemoActions(
    tab === 'promotions' ? [{ label: 'Admin Demo', onClick: () => setForm({ code: 'SPRING27', discount: 'First month free', dates: 'Mar 1 – Mar 31, 2027' }) }] : [],
  );

  /* Claims */
  const decideClaim = (c: Claim, outcome: 'refunded' | 'rejected' | null) => {
    write({ ...store, claims: Object.fromEntries(Object.entries({ ...store.claims, [c.id]: outcome }).filter(([, v]) => v)) as Saved['claims'] });
    setConfirming(null);
    if (outcome === 'refunded') setNote(`Approved a $${FEE} refund to ${c.member} (${c.meta}). It goes back to the card on file in 5–10 days, and the member is told.`);
    else if (outcome === 'rejected') setNote(`Rejected the claim from ${c.member} (${c.meta}). The member is told why and can ask support to look again.`);
    else setNote(null);
  };

  /* Promotions */
  const setPromos = (next: Promo[]) => write({ ...store, promos: next });
  const update = (id: string, patch: Partial<Promo>) => setPromos(promos.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  const code = form.code.trim().toUpperCase();
  const taken = promos.some((p) => p.code === code && p.id !== editing);
  const errors = {
    code: !code ? 'Enter a code' : taken ? 'That code is already in use' : /\s/.test(code) ? 'Use letters and numbers, no spaces' : undefined,
    discount: !form.discount.trim() ? 'Enter the discount' : undefined,
    dates: !form.dates.trim() ? 'Enter the dates' : undefined,
  };
  const valid = !errors.code && !errors.discount && !errors.dates;

  const resetForm = () => {
    setForm(BLANK);
    setEditing(null);
    setTried(false);
  };
  const focusForm = () => {
    // After the tab renders: bring the form into view and put the cursor in Code
    requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      formRef.current?.querySelector('input')?.focus({ preventScroll: true });
    });
  };
  const submit = () => {
    setTried(true);
    if (!valid) return;
    if (editing) {
      update(editing, { code, discount: form.discount.trim(), dates: form.dates.trim() });
      setNote(`Saved changes to ${code}.`);
      setOpenPromo(editing);
    } else {
      const id = `n${Date.now()}`;
      setPromos([{ id, code, discount: form.discount.trim(), dates: form.dates.trim(), kind: 'Code', who: 'New members', redeemed: 0, status: 'Scheduled' }, ...promos]);
      setNote(`Created ${code}: ${form.discount.trim()}, ${form.dates.trim()}. It goes live on its start date.`);
      setOpenPromo(id);
    }
    resetForm();
  };

  const facts = (list: Fact[]) => (
    <dl className="hc-ad20-facts">
      {list.map(([k, v]) => (
        <div key={k}>
          <dt className="hc-small hc-muted">{k}</dt>
          <dd className="hc-medium-semibold">{v}</dd>
        </div>
      ))}
    </dl>
  );

  const claimStatus = (c: Claim) =>
    c.done === 'refunded' ? (
      <StatusPill label="Refunded" tone="success" />
    ) : c.done === 'rejected' ? (
      <StatusPill label="Rejected" tone="danger" />
    ) : eligible(c) ? (
      <StatusPill label="To review" tone="warning" />
    ) : (
      <StatusPill label="Not eligible" tone="neutral" />
    );

  const guarantee = (
    <>
      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table hc-ad20-table">
          <thead>
            <tr>
              <th scope="col">Member</th>
              <th scope="col">Saved</th>
              <th scope="col">Term end</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {claims.map((c) => {
              const expanded = openClaim === c.id;
              return (
                <Fragment key={c.id}>
                  <tr className={[expanded ? 'is-current' : '', c.done || !eligible(c) ? 'hc-ad20-quiet' : ''].filter(Boolean).join(' ') || undefined}>
                    <th scope="row">
                      <button
                        type="button"
                        className="hc-support-table__select hc-admin-cell hc-ad20-open"
                        aria-expanded={expanded}
                        aria-controls={`hc-ad20-${c.id}`}
                        onClick={() => {
                          setOpenClaim(expanded ? null : c.id);
                          setConfirming(null);
                        }}
                      >
                        <span>{c.member}</span>
                        <span className="hc-small hc-muted">{c.meta}</span>
                      </button>
                    </th>
                    <td className="hc-admin-nowrap">${saved(c)}</td>
                    <td className="hc-admin-nowrap">{c.termEnd}</td>
                    <td className="hc-admin-nowrap">{claimStatus(c)}</td>
                  </tr>
                  {expanded && (
                    <tr id={`hc-ad20-${c.id}`} className="hc-ad20-detail is-current">
                      <td colSpan={4}>
                        <div className="hc-ad20-detail__body">
                          <h3 className="hc-large-bold">
                            Claim · saved ${saved(c)} of ${FEE}
                          </h3>
                          {facts([
                            ['Warranty claims paid', `$${c.warranty}`],
                            ['Fair-price savings', `$${c.fairPrice}`],
                            ['Rebates and deals', `$${c.rebates}`],
                          ])}
                          {c.done ? (
                            <div className="hc-ad20-act">
                              <p className="hc-small hc-muted">
                                {c.done === 'refunded' ? `$${FEE} refunded to the card on file.` : 'Rejected: no refund. The member was told why.'}
                              </p>
                              {store.claims[c.id] && (
                                <Button size="small" variant="secondary" onClick={() => decideClaim(c, null)}>
                                  Undo
                                </Button>
                              )}
                            </div>
                          ) : !eligible(c) ? (
                            <p className="hc-small hc-muted">
                              Saved ${saved(c)}, more than the ${FEE} fee: the guarantee is met, so no refund is due.
                            </p>
                          ) : confirming === c.id ? (
                            <div className="hc-ad20-confirm" role="group" aria-label="Reject this claim">
                              <p className="hc-medium-semibold">Reject this claim?</p>
                              <p className="hc-small hc-muted">
                                The member gets no refund and is told why. They can ask support to look again.
                              </p>
                              <div className="hc-support-actions">
                                <Button size="small" variant="destructive" onClick={() => decideClaim(c, 'rejected')}>
                                  Reject claim
                                </Button>
                                <Button size="small" variant="secondary" onClick={() => setConfirming(null)}>
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className="hc-support-actions">
                              <Button onClick={() => decideClaim(c, 'refunded')}>Approve ${FEE} refund</Button>
                              <Button variant="secondary" onClick={() => setConfirming(c.id)}>
                                Reject
                              </Button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="hc-small hc-muted">First guarantee claims cannot arrive before March 2028.</p>
    </>
  );

  const promotions = (
    <>
      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table hc-ad20-table">
          <thead>
            <tr>
              <th scope="col">Promotion</th>
              <th scope="col">Dates</th>
              <th scope="col">Redeemed</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {promos.map((p) => {
              const expanded = openPromo === p.id;
              const confirmKey = `end:${p.id}`;
              return (
                <Fragment key={p.id}>
                  <tr className={[expanded ? 'is-current' : '', p.status === 'Ended' ? 'hc-ad20-quiet' : ''].filter(Boolean).join(' ') || undefined}>
                    <th scope="row">
                      <button
                        type="button"
                        className="hc-support-table__select hc-admin-cell hc-ad20-open"
                        aria-expanded={expanded}
                        aria-controls={`hc-ad20-${p.id}`}
                        onClick={() => {
                          setOpenPromo(expanded ? null : p.id);
                          setConfirming(null);
                        }}
                      >
                        <span>{p.code}</span>
                        <span className="hc-small hc-muted">
                          {p.kind} · {p.discount}
                        </span>
                      </button>
                    </th>
                    <td>{p.dates}</td>
                    <td className="hc-admin-nowrap">{p.redeemed.toLocaleString('en-US')}</td>
                    <td className="hc-admin-nowrap">
                      <StatusPill label={p.status} tone={PROMO_TONE[p.status]} />
                    </td>
                  </tr>
                  {expanded && (
                    <tr id={`hc-ad20-${p.id}`} className="hc-ad20-detail is-current">
                      <td colSpan={4}>
                        <div className="hc-ad20-detail__body">
                          {facts([
                            ['Discount', p.discount],
                            ['Who can use it', p.who],
                            ['Kind', p.kind],
                          ])}
                          {p.status === 'Ended' ? (
                            <p className="hc-small hc-muted">Ended: the code no longer works. Members who used it keep their discount.</p>
                          ) : confirming === confirmKey ? (
                            <div className="hc-ad20-confirm" role="group" aria-label={`End ${p.code}`}>
                              <p className="hc-medium-semibold">End {p.code}?</p>
                              <p className="hc-small hc-muted">
                                The code stops working now and can’t be turned back on. Members who already used it keep their discount.
                              </p>
                              <div className="hc-support-actions">
                                <Button
                                  size="small"
                                  variant="destructive"
                                  onClick={() => {
                                    update(p.id, { status: 'Ended' });
                                    setConfirming(null);
                                    if (editing === p.id) resetForm();
                                    setNote(`Ended ${p.code}. It no longer works; members who used it keep their discount.`);
                                  }}
                                >
                                  End promotion
                                </Button>
                                <Button size="small" variant="secondary" onClick={() => setConfirming(null)}>
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className="hc-support-actions">
                              <Button
                                size="small"
                                variant="secondary"
                                onClick={() => {
                                  setEditing(p.id);
                                  setForm({ code: p.code, discount: p.discount, dates: p.dates });
                                  setTried(false);
                                  focusForm();
                                }}
                              >
                                Edit
                              </Button>
                              {p.status === 'Paused' ? (
                                <Button
                                  size="small"
                                  variant="secondary"
                                  onClick={() => {
                                    update(p.id, { status: p.was ?? 'Live', was: undefined });
                                    setNote(`Resumed ${p.code}. Members can redeem it again.`);
                                  }}
                                >
                                  Resume
                                </Button>
                              ) : (
                                <Button
                                  size="small"
                                  variant="secondary"
                                  onClick={() => {
                                    update(p.id, { status: 'Paused', was: p.status });
                                    setNote(`Paused ${p.code}. Nobody can redeem it until you resume it.`);
                                  }}
                                >
                                  Pause
                                </Button>
                              )}
                              <Button size="small" variant="secondary" onClick={() => setConfirming(confirmKey)}>
                                End
                              </Button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <div ref={formRef}>
        <Card gap={3} aria-labelledby="hc-ad20-form-title">
          <h2 id="hc-ad20-form-title" className="hc-large-bold">
            {editing ? `Edit ${promos.find((p) => p.id === editing)?.code ?? 'promotion'}` : 'New promotion'}
          </h2>
          <div className="hc-support__grid3">
            <Input
              label="Code" required
              value={form.code}
              onValueChange={(v) => setForm({ ...form, code: v.toUpperCase() })}
              error={tried ? errors.code : undefined}
            />
            <Input label="Discount" required value={form.discount} onValueChange={(v) => setForm({ ...form, discount: v })} error={tried ? errors.discount : undefined} />
            <Input label="Dates" required value={form.dates} onValueChange={(v) => setForm({ ...form, dates: v })} error={tried ? errors.dates : undefined} />
          </div>
          <div className="hc-support-actions">
            <Button onClick={submit}>{editing ? 'Save changes' : 'Create'}</Button>
            {(editing || form.code || form.discount || form.dates) && (
              <Button variant="secondary" onClick={resetForm}>
                Cancel
              </Button>
            )}
          </div>
        </Card>
      </div>
    </>
  );

  return (
    <AdminPage
      active="money"
      breadcrumb={useAdminCrumb('Promotions and savings guarantee')}
      title="Promotions and savings guarantee"
      subtitle="Guarantee claims from annual members · promotion codes"
      actions={
        <Button
          onClick={() => {
            setTab('promotions');
            resetForm();
            focusForm();
          }}
        >
          New promotion
        </Button>
      }
    >
      <div className="hc-support__grid3">
        <StatTile label="Claims to review" value={toReview.length} meta={`Saved less than $${FEE}`} />
        <StatTile label="Refunds approved" value={`$${refunded.length * FEE}`} meta={`${refunded.length} ${refunded.length === 1 ? 'claim' : 'claims'}`} />
        <StatTile label="Promotions live" value={live} meta={`${scheduled} scheduled · ${paused} paused`} />
      </div>

      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note}
        </Banner>
      )}

      <div className="hc-support-tabs" role="tablist" aria-label="Promotions and savings guarantee">
        {(['guarantee', 'promotions'] as const).map((t) => (
          <button
            key={t}
            id={`hc-ad20-tab-${t}`}
            type="button"
            role="tab"
            className="hc-support-tabs__tab hc-focus-ring"
            aria-selected={tab === t}
            aria-controls="hc-ad20-panel"
            onClick={() => {
              setTab(t);
              setConfirming(null);
            }}
          >
            {t === 'guarantee' ? `Savings guarantee · ${toReview.length}` : `Promotions · ${notEnded}`}
          </button>
        ))}
      </div>

      <div id="hc-ad20-panel" role="tabpanel" aria-labelledby={`hc-ad20-tab-${tab}`} className="hc-support__stack">
        {tab === 'guarantee' ? guarantee : promotions}
      </div>
    </AdminPage>
  );
}
