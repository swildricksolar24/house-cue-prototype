import { Fragment, useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import { logAuditEntry } from './_audit-data';
import './AD35-data-licensing.css';

type Status = 'Draft' | 'Legal review' | 'Delivered' | 'Ended';
type Dataset = {
  id: string;
  name: string;
  version: string;
  buyer: string;
  /** Homes in the opt-in snapshot (null: no snapshot yet) */
  homes: number | null;
  status: Status;
  fields: string;
  excluded: string;
  /** When the opt-in snapshot was taken */
  snapshot?: string;
  /** Homes that turned off Share anonymized home data since the snapshot (dropped before delivery) */
  optOuts?: number;
  /** The snapshot was taken after the open Delete account request, so it already leaves that home out */
  excludesDeletion?: boolean;
  /** Homes that went out on delivery, when fewer than the snapshot (opt-outs dropped) */
  sent?: number;
  deliveredOn?: string;
  endedOn?: string;
};

/** The setting homeowners turn on to be in a dataset (sign-up consents C41, Settings C34) */
const SETTING = 'Share anonymized home data';
const EXCLUDED = 'Email data, deleted accounts';

/** Figma's three datasets, then two delivered earlier in 2026 so "Datasets delivered · 3" counts real rows */
const DATASETS: Dataset[] = [
  {
    id: 'hvac',
    name: 'HVAC age and service, AZ',
    version: 'v1',
    buyer: 'Manufacturer',
    homes: 4120,
    status: 'Delivered',
    fields: 'Age, brand, service dates, ZIP3',
    excluded: EXCLUDED,
    snapshot: 'Sep 22, 2026',
    deliveredOn: 'Sep 30, 2026',
  },
  {
    id: 'water-heater',
    name: 'Water heater failures',
    version: 'v2',
    buyer: 'Insurer',
    homes: 3870,
    status: 'Legal review',
    fields: 'Age, brand, failure, ZIP3',
    excluded: EXCLUDED,
    snapshot: 'Nov 16, 2026',
    optOuts: 9,
  },
  {
    id: 'appliance',
    name: 'Appliance replacements',
    version: 'v1',
    buyer: 'Retailer',
    homes: null,
    status: 'Draft',
    fields: 'Appliance, age at replacement, ZIP3',
    excluded: EXCLUDED,
  },
  {
    id: 'roof',
    name: 'Roof age by ZIP3',
    version: 'v1',
    buyer: 'Insurer',
    homes: 3410,
    status: 'Delivered',
    fields: 'Roof type, age, ZIP3',
    excluded: EXCLUDED,
    snapshot: 'Jun 3, 2026',
    deliveredOn: 'Jun 12, 2026',
  },
  {
    id: 'pool',
    name: 'Pool equipment service',
    version: 'v1',
    buyer: 'Manufacturer',
    homes: 1180,
    status: 'Delivered',
    fields: 'Equipment, age, service dates, ZIP3',
    excluded: EXCLUDED,
    snapshot: 'Mar 26, 2026',
    deliveredOn: 'Apr 3, 2026',
  },
];

/** Homes in Appliance replacements when the admin builds its snapshot today */
const APPLIANCE_SNAPSHOT = 2960;

const TONES: Record<Status, StatusTone> = { Draft: 'neutral', 'Legal review': 'warning', Delivered: 'success', Ended: 'neutral' };
const FILTERS = ['All', 'Draft', 'Legal review', 'Delivered', 'Ended'] as const;
type Filter = (typeof FILTERS)[number];
const num = (n: number) => n.toLocaleString('en-US');

/* ---------------- This visit's changes (session storage, so they survive a trip to another page) ---------------- */

const KEY = 'hc-admin-ad35';
const signal = createSignal();
const read = () => loadJson<Record<string, Partial<Dataset>>>('session', KEY, {});
const change = (id: string, patch: Partial<Dataset>) => {
  const all = read();
  saveJson('session', KEY, { ...all, [id]: { ...all[id], ...patch } });
  signal.emit();
};

/**
 * The open deletion request on Privacy requests (AD15, request p1: a homeowner's Delete account from the web page, the
 * one support logged as "Routed to AD15" on SS22). Read from AD15's visit store so its status here matches that page.
 */
function useDeletionRequest() {
  const status = loadJson<Record<string, { status?: string }>>('session', 'hc-admin-ad15', {}).p1?.status ?? 'Waiting: open job';
  return { open: status !== 'Done', status };
}

/**
 * AD35 Data licensing — Figma web 215:7323 (J4 Admin, Settings). Anonymized datasets sold to manufacturers, insurers and
 * retailers, built only from homes whose owners turned on "Share anonymized home data" (sign-up consents, Settings).
 * Never names, emails or addresses. Nav: Platform, as Figma highlights it.
 * Review change (redesign for the ~726px content column): Figma draws the two tiles and the table (Dataset, Buyer,
 * Homes, Status) with the selected dataset's card in a 440px column beside them. Here a dataset opens under its own row
 * (Water heater failures starts open, as drawn) with Figma's card: Opt-in snapshot, Fields, Excluded, the anonymization
 * check and Deliver. A muted line under each dataset gives its version and snapshot or delivery date.
 * Review change: two delivered datasets (Roof age by ZIP3, Pool equipment service) are added to Figma's three so the
 * "Datasets delivered · 3" tile counts real rows; the tile is counted from delivery dates in 2026. Filter chips with
 * counts (not in Figma): All · Draft · Legal review · Delivered · Ended.
 * Review change (privacy): opt-outs win over a snapshot. The open dataset shows who left since its snapshot: homes that
 * turned off Share anonymized home data, and the open Delete account request on Privacy requests (its status read from
 * that page; it came in Nov 17, after the Nov 16 snapshot, while a snapshot built today already leaves it out). Deliver asks first, drops those homes and delivers the rest (3,860 of Figma's 3,870); the Homes column
 * then shows what went out. A card under the table says who is in a dataset and that support's AI-call and marketing
 * opt-outs don't change it, in the words the Privacy and opt-out log uses. It links Privacy requests (?from=licensing).
 * Review change: every status has an action. Draft: Build snapshot (takes the opt-in snapshot, runs the anonymization
 * check, moves to Legal review). Legal review: Deliver (Figma). Delivered: End license (asks first; the buyer must
 * delete its copy). Each shows a banner and is logged to the System audit log.
 * Review change: Figma's breadcrumb parent is Affiliate partners; the page follows ?from= (from Affiliate partners it
 * reads as drawn). An "Other partner settings" card links Partner programs and Affiliate partners (?from=licensing).
 */
export default function DataLicensing(_: ScreenProps) {
  signal.useChanges();
  const saved = read();
  const deletion = useDeletionRequest();
  const [filter, setFilter] = useState<Filter>('All');
  const [open, setOpen] = useState<string | null>('water-heater');
  const [confirming, setConfirming] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const all = DATASETS.map((d) => ({ ...d, ...saved[d.id] }));
  const rows = all.filter((d) => filter === 'All' || d.status === filter);
  const delivered2026 = all.filter((d) => d.deliveredOn?.endsWith('2026')).length;

  /** Homes that left since the snapshot: opt-outs, plus the open deletion request */
  const counted = (d: Dataset) => deletion.open && !d.excludesDeletion;
  const leaving = (d: Dataset) => (d.optOuts ?? 0) + (counted(d) ? 1 : 0);
  const toDeliver = (d: Dataset) => (d.homes ?? 0) - leaving(d);

  const audit = (action: string, d: Dataset, reason: string, details: [string, string][]) =>
    logAuditEntry({
      action,
      object: `${d.name} · ${d.version}`,
      reason,
      kinds: [],
      details: [['Buyer', d.buyer], ...details],
      links: [{ label: 'Open Data licensing', to: adminPath('AD35', '?from=system-audit') }],
    });

  const build = (d: Dataset) => {
    change(d.id, { homes: APPLIANCE_SNAPSHOT, status: 'Legal review', snapshot: 'Nov 18, 2026', optOuts: 0, excludesDeletion: true });
    audit('Built dataset snapshot', d, 'Opt-in snapshot and anonymization check', [
      ['Opt-in snapshot', `${num(APPLIANCE_SNAPSHOT)} homes`],
      ['Fields', d.fields],
      ['Excluded', d.excluded],
      ['Anonymization check', 'Passed'],
    ]);
    setNote(`Built ${d.name} · ${d.version}: ${num(APPLIANCE_SNAPSHOT)} opted-in homes. The anonymization check passed, and it’s in legal review. The change is in the System audit log.`);
  };

  const deliver = (d: Dataset) => {
    const homes = toDeliver(d);
    const left = leaving(d);
    change(d.id, { sent: homes, status: 'Delivered', deliveredOn: 'Nov 18, 2026' });
    audit('Delivered dataset', d, 'Legal review done', [
      ['Homes delivered', num(homes)],
      ['Dropped since the snapshot', `${left} (opted out or asked to delete their account)`],
      ['Excluded', d.excluded],
    ]);
    setConfirming(null);
    setNote(
      `Delivered ${d.name} · ${d.version} to the ${d.buyer.toLowerCase()}: ${num(homes)} homes${left ? `. ${left} that left since the snapshot were dropped` : ''}. The change is in the System audit log.`,
    );
  };

  const end = (d: Dataset) => {
    change(d.id, { status: 'Ended', endedOn: 'Nov 18, 2026' });
    audit('Ended data license', d, 'License ended by super-admin', [
      ['Delivered', d.deliveredOn ?? '—'],
      ['Buyer must', 'Delete its copy within 30 days (contract)'],
    ]);
    setConfirming(null);
    setNote(`Ended the license for ${d.name} · ${d.version}. The ${d.buyer.toLowerCase()} must delete its copy, and no new versions go out. The change is in the System audit log.`);
  };

  const meta = (d: Dataset) =>
    d.status === 'Draft'
      ? `${d.version} · no snapshot yet`
      : d.status === 'Legal review'
        ? `${d.version} · snapshot ${d.snapshot?.replace(', 2026', '')}`
        : d.status === 'Ended'
          ? `${d.version} · ended ${d.endedOn?.replace(', 2026', '')}`
          : `${d.version} · delivered ${d.deliveredOn?.replace(', 2026', '')}`;

  return (
    <AdminPage
      active="platform"
      breadcrumb={useAdminCrumb('Data licensing')}
      title="Data licensing"
      subtitle="Anonymized datasets from opted-in homes only · super-admin builds"
    >
      <div className="hc-support__grid2">
        <StatTile label="Opted-in homes" value="4,812" meta="of 21,300" />
        <StatTile label="Datasets delivered" value={delivered2026} meta="2026" />
      </div>

      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note}
        </Banner>
      )}

      <ChipGroup aria-label="Filter datasets">
        {FILTERS.map((f) => (
          <Chip
            key={f}
            size="small"
            selected={filter === f}
            onClick={() => {
              setFilter(f);
              setConfirming(null);
            }}
          >
            {f} · {all.filter((d) => f === 'All' || d.status === f).length}
          </Chip>
        ))}
      </ChipGroup>

      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table">
          <thead>
            <tr>
              <th scope="col">Dataset</th>
              <th scope="col">Buyer</th>
              <th scope="col">Homes</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => {
              const expanded = open === d.id;
              const facts: [string, string][] = [
                ['Opt-in snapshot', d.homes === null ? 'Not taken yet' : `${num(d.homes)} homes`],
                ['Fields', d.fields],
                ['Excluded', d.excluded],
              ];
              if (d.status === 'Legal review') facts.push(['Snapshot taken', d.snapshot ?? '—']);
              if (d.sent !== undefined) facts.push(['Homes delivered', num(d.sent)]);
              if (d.deliveredOn) facts.push(['Delivered', d.deliveredOn]);
              if (d.endedOn) facts.push(['License ended', d.endedOn]);
              return (
                <Fragment key={d.id}>
                  <tr className={[expanded ? 'is-current' : '', d.status === 'Ended' ? 'hc-ad35-quiet' : ''].filter(Boolean).join(' ') || undefined}>
                    <th scope="row">
                      <button
                        type="button"
                        className="hc-support-table__select hc-admin-cell hc-ad35-open"
                        aria-expanded={expanded}
                        aria-controls={`hc-ad35-${d.id}`}
                        onClick={() => {
                          setOpen(expanded ? null : d.id);
                          setConfirming(null);
                        }}
                      >
                        <span>{d.name}</span>
                        <span className="hc-small hc-muted">{meta(d)}</span>
                      </button>
                    </th>
                    <td>{d.buyer}</td>
                    <td className="hc-admin-nowrap">{d.homes === null ? '—' : num(d.sent ?? d.homes)}</td>
                    <td className="hc-admin-nowrap">
                      <StatusPill label={d.status} tone={TONES[d.status]} />
                    </td>
                  </tr>
                  {expanded && (
                    <tr id={`hc-ad35-${d.id}`} className="hc-ad35-detail is-current">
                      <td colSpan={4}>
                        <div className="hc-ad35-detail__body">
                          <h3 className="hc-large-bold">
                            {d.name} · {d.version}
                          </h3>
                          <div className="hc-support__grid2">
                            <dl className="hc-support-kv">
                              {facts.map(([k, v]) => (
                                <div key={k}>
                                  <dt>{k}</dt>
                                  <dd>{v}</dd>
                                </div>
                              ))}
                            </dl>
                            {d.status === 'Legal review' ? (
                              <div className="hc-ad35-left">
                                <h4 className="hc-medium-semibold">Left since the snapshot</h4>
                                <ul className="hc-small">
                                  <li>
                                    {d.optOuts ?? 0} {d.optOuts === 1 ? 'home' : 'homes'} turned off {SETTING}
                                  </li>
                                  {counted(d) && <li>1 Delete account request on Privacy requests ({deletion.status})</li>}
                                </ul>
                                <p className="hc-small hc-muted">
                                  {leaving(d) ? `Dropped before delivery: ${num(toDeliver(d))} homes go out.` : 'Nobody left: every home in the snapshot goes out.'}
                                </p>
                                {deletion.open && d.excludesDeletion && (
                                  <p className="hc-small hc-muted">The open Delete account request was left out when this snapshot was built.</p>
                                )}
                                {deletion.open && (
                                  <Button variant="link" to={adminPath('AD15', '?from=licensing')}>
                                    Open Privacy requests
                                  </Button>
                                )}
                              </div>
                            ) : d.status === 'Draft' ? (
                              <p className="hc-small hc-muted">
                                Build snapshot takes today’s opted-in homes, leaves out email data, deleted accounts and open deletion requests, then runs the anonymization check.
                              </p>
                            ) : d.status === 'Delivered' ? (
                              <p className="hc-small hc-muted">
                                Delivered to the {d.buyer.toLowerCase()}. Homes that opt out later are left out of the next version.
                              </p>
                            ) : (
                              <p className="hc-small hc-muted">License ended. The buyer must delete its copy; no new versions go out.</p>
                            )}
                          </div>

                          {d.status === 'Legal review' && (
                            <Banner tone="success" title="Anonymization check passed">
                              No slice under the minimum home count.
                            </Banner>
                          )}

                          {confirming === d.id ? (
                            <div className="hc-ad35-confirm" role="group" aria-label={d.status === 'Delivered' ? 'End this license' : 'Deliver this dataset'}>
                              {d.status === 'Delivered' ? (
                                <>
                                  <p className="hc-medium-semibold">End the license for {d.name}?</p>
                                  <p className="hc-small hc-muted">The {d.buyer.toLowerCase()} must delete its copy within 30 days, and no new versions go out. This can’t be undone.</p>
                                </>
                              ) : (
                                <>
                                  <p className="hc-medium-semibold">
                                    Deliver {num(toDeliver(d))} homes to the {d.buyer.toLowerCase()}?
                                  </p>
                                  <p className="hc-small hc-muted">
                                    {leaving(d) ? `${leaving(d)} homes that left since the snapshot are dropped first. ` : ''}Delivered data can’t be called back.
                                  </p>
                                </>
                              )}
                              <div className="hc-support-actions">
                                {d.status === 'Delivered' ? (
                                  <Button size="small" variant="destructive" onClick={() => end(d)}>
                                    End license
                                  </Button>
                                ) : (
                                  <Button size="small" onClick={() => deliver(d)}>
                                    Deliver {num(toDeliver(d))} homes
                                  </Button>
                                )}
                                <Button size="small" variant="secondary" onClick={() => setConfirming(null)}>
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          ) : d.status === 'Legal review' ? (
                            <div className="hc-support-actions">
                              <Button onClick={() => setConfirming(d.id)}>Deliver</Button>
                            </div>
                          ) : d.status === 'Draft' ? (
                            <div className="hc-support-actions">
                              <Button onClick={() => build(d)}>Build snapshot</Button>
                            </div>
                          ) : d.status === 'Delivered' ? (
                            <div className="hc-support-actions">
                              <Button variant="secondary" onClick={() => setConfirming(d.id)}>
                                End license
                              </Button>
                            </div>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {!rows.length && (
              <tr>
                <td colSpan={4} className="hc-muted">
                  No datasets here.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Card gap={2}>
        <h2 className="hc-large-bold">Who is in a dataset</h2>
        <p className="hc-medium">
          Only homes whose owners turned on {SETTING}, at sign-up or in Settings. Never names, emails or addresses. Email
          data is never used for data licensing. Homes that turn it off, and accounts with a Delete account request, are
          dropped before every delivery.
        </p>
        <p className="hc-small hc-muted">
          AI-call and marketing opt-outs (support’s Privacy and opt-out log) don’t change who is in a dataset; {SETTING} does.
        </p>
        <div>
          <Button variant="link" to={adminPath('AD15', '?from=licensing')}>
            Open Privacy requests
          </Button>
        </div>
      </Card>

      <Card gap={2}>
        <h2 className="hc-large-bold">Other partner settings</h2>
        <ul className="hc-ad35-related">
          <li>
            <Button variant="link" to={adminPath('AD34', '?from=licensing')}>
              Partner programs
            </Button>
            <span className="hc-small hc-muted">Inspector and realtor partners · gift links</span>
          </li>
          <li>
            <Button variant="link" to={adminPath('AD28', '?from=licensing')}>
              Affiliate partners
            </Button>
            <span className="hc-small hc-muted">Retail partners whose links the homeowner app uses for parts</span>
          </li>
        </ul>
      </Card>
    </AdminPage>
  );
}
