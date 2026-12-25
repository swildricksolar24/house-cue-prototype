import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import type { IconName } from '../../../components/Icon/Icon';
import { Input, RequiredMark } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { Select } from '../../../components/Select/Select';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { Switch } from '../../../components/Switch/Switch';
import { useDemoActions } from '../../prototype/DemoTools';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import { logAuditEntry } from './_audit-data';
import './AD21-reports-and-exports.css';

type Kind = 'finance' | 'operations' | 'vendor' | 'agent';

/** Run a report: Figma's Finance, Operations, Vendor, plus AI agent (the export AD10 opens this page for) */
const KINDS: { id: Kind; title: string; description: string; icon: IconName; file: string; rows: number }[] = [
  { id: 'finance', title: 'Finance', description: 'Fees, holds, payouts · refunds, chargebacks, clawbacks', icon: 'dollar-sign', file: 'finance', rows: 1284 },
  { id: 'operations', title: 'Operations', description: 'Bookings by metro', icon: 'dashboard', file: 'operations', rows: 412 },
  { id: 'vendor', title: 'Vendor', description: 'Tiers and plans', icon: 'tasks', file: 'vendors', rows: 268 },
  { id: 'agent', title: 'AI agent', description: 'Agent actions and outreach', icon: 'shield', file: 'agent-actions', rows: 3906 },
];
const kindById = (k: Kind) => KINDS.find((x) => x.id === k)!;

/** The report table (Figma's four rows, then the AI agent log) */
const REPORTS: { id: string; kind: Kind; name: string; period: string; locked: boolean; lastRun: string }[] = [
  { id: 'finance', kind: 'finance', name: 'Finance · fees, holds, payouts', period: 'Oct 2026', locked: true, lastRun: 'Nov 2' },
  { id: 'refunds', kind: 'finance', name: 'Refunds, chargebacks, clawbacks', period: 'Oct 2026', locked: true, lastRun: 'Nov 2' },
  { id: 'operations', kind: 'operations', name: 'Operations · bookings by metro', period: 'Nov 2026', locked: false, lastRun: 'Today' },
  { id: 'vendor', kind: 'vendor', name: 'Vendor · tiers and plans', period: 'Nov 2026', locked: false, lastRun: 'Nov 30' },
  { id: 'agent', kind: 'agent', name: 'AI agent · actions and outreach', period: 'Nov 2026', locked: false, lastRun: 'Nov 17' },
];

/** Periods: closed months are locked (Figma: "closed periods are locked") */
const PERIODS = [
  { value: 'November 2026', short: 'Nov 2026', file: '2026-11', closed: false },
  { value: 'October 2026', short: 'Oct 2026', file: '2026-10', closed: true },
  { value: 'September 2026', short: 'Sep 2026', file: '2026-09', closed: true },
];
const periodByShort = (s: string) => PERIODS.find((p) => p.short === s);
const periodByValue = (v: string) => PERIODS.find((p) => p.value === v);

/** Admin Demo's reason for including personal data, per report */
const DEMO_REASON: Record<Kind, string> = {
  finance: 'Year-end 1099 prep: payouts by vendor for the accountant',
  operations: 'Metro launch review needs booking addresses by ZIP',
  vendor: 'Insurance carrier audit of vendor contacts on the Pro plan',
  agent: 'Privacy request review: outreach to homeowners who opted out',
};

/** ?from= → the report that page exports */
const FROM_KIND: Record<string, Kind> = { ledger: 'finance', audit: 'agent' };

type Export = {
  id: string;
  kind: Kind;
  /** Title when it isn't the report kind's (the seeded runs name their report) */
  label?: string;
  period: string;
  file: string;
  rows: number;
  /** Who · when line */
  by: string;
  personal: boolean;
  monthly: boolean;
  /** When it was started (ms); ready a moment later */
  at: number;
};

/** Exports before this visit (the Nov 2 month-end runs) */
const SEEDED: Export[] = [
  { id: 'x-1102b', kind: 'finance', label: 'Refunds, chargebacks, clawbacks', period: 'October 2026', file: 'refunds-chargebacks-clawbacks-2026-10.csv', rows: 96, by: 'Nov 2 · Priya N. · month-end close', personal: false, monthly: true, at: 0 },
  { id: 'x-1102a', kind: 'finance', label: 'Finance · fees, holds, payouts', period: 'October 2026', file: 'finance-2026-10.csv', rows: 1188, by: 'Nov 2 · Priya N. · month-end close', personal: false, monthly: true, at: 0 },
];

/* ---------------- This visit's runs (session, so they survive moving between admin pages) ---------------- */

type ReportsState = { exports: Export[]; lastRun: Record<string, string> };
const KEY = 'hc-admin-reports';
const signal = createSignal();
const read = (): ReportsState => ({ exports: [], lastRun: {}, ...loadJson<Partial<ReportsState>>('session', KEY, {}) });
function update(change: (s: ReportsState) => ReportsState) {
  saveJson('session', KEY, change(read()));
  signal.emit();
}
function useReports() {
  signal.useChanges();
  return read();
}

const READY_AFTER = 1500;
const isReady = (x: Export, now: number) => now - x.at >= READY_AFTER;

type Form = { kind: Kind | ''; period: string; personal: boolean; reason: string; monthly: boolean };

/**
 * AD21 Reports and exports — Figma web 215:6763 (J4 Admin, AW21). Finance, operations, vendor and AI agent reports
 * by period; closed periods are locked. Nav: Platform, as Figma highlights.
 * Review change (redesign for the ~726px content column): Figma's two columns (the report table | a 440px Run a report
 * card and its footnote) are stacked: the table, then the card (its option cards two by two), then the footnote.
 * Review change: a fifth report, "AI agent · actions and outreach", and a fourth option, AI agent, so the Export
 * button on the Agent action audit log (AD10, ?from=audit) has a report to land on. Arriving from AD10 selects AI
 * agent; from the Payments and holdback ledger (AD07, ?from=ledger) selects Finance. Opened directly nothing is
 * selected (forms start blank; Admin Demo on the helper menu picks Finance and November 2026).
 * Review change: the option cards use the nav's icons (Finance dollar sign, Operations dashboard, Vendor tasks, AI
 * agent shield; Figma: a home icon on each) and a description of what the report holds. Finance runs both finance
 * reports (fees, holds, payouts and refunds, chargebacks, clawbacks).
 * Review change: Period is a select (November, October, September 2026; Figma: a field showing November 2026); a
 * closed month says it's locked and that a re-run gives the same numbers. A report's name in the table is a button
 * that sets the card to that report and its period.
 * Review change: Include personal data (Admin only · reason required · logged) shows a required Reason when on. A
 * "Repeat every month" switch (new) schedules the report for the 1st of each month.
 * Review change (actions, Figma draws the buttons only): Run report needs a report and a period (and a reason with
 * personal data). It logs to the System audit log, sets the report's Last run to Today, shows a banner, and adds a row
 * to Exports (new section, with the Nov 2 month-end runs): Running, then Ready a moment later with Download.
 * Download shows a banner naming the file; the prototype saves nothing.
 * Review change: Figma's Last run for Vendor · tiers and plans is Nov 30 (after the console's Nov 18); kept as drawn.
 * Figma's breadcrumb parent ("System audit log") follows ?from= like every admin page.
 * Review change: a line under the footnote links to Partner programs (AD34, ?from=reports), whose Figma breadcrumb
 * parent is this page (Figma draws no link here).
 */
export default function ReportsAndExports(_: ScreenProps) {
  const [params] = useSearchParams();
  const crumb = useAdminCrumb('Reports and exports');
  const state = useReports();
  const preset = FROM_KIND[params.get('from') ?? ''];
  const [form, setForm] = useState<Form>({ kind: preset ?? '', period: '', personal: false, reason: '', monthly: false });
  const [reasonError, setReasonError] = useState(false);
  const [note, setNote] = useState<{ tone: 'success' | 'info'; text: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const exports = [...state.exports, ...SEEDED];
  const running = exports.some((x) => !isReady(x, now));
  // While an export is running, tick until it's ready
  useEffect(() => {
    if (!running) return;
    const t = window.setTimeout(() => setNow(Date.now()), 300);
    return () => window.clearTimeout(t);
  }, [running, now]);

  useDemoActions([
    {
      label: 'Admin Demo',
      onClick: () => {
        setForm({
          ...form,
          kind: form.kind || 'finance',
          period: 'November 2026',
          reason: form.personal ? DEMO_REASON[form.kind || 'finance'] : form.reason,
        });
        setReasonError(false);
      },
    },
  ]);

  const period = periodByValue(form.period);
  const ready = !!form.kind && !!period && (!form.personal || !!form.reason.trim());

  const run = () => {
    if (!form.kind || !period) return;
    if (form.personal && !form.reason.trim()) {
      setReasonError(true);
      return;
    }
    const k = kindById(form.kind);
    const file = `${k.file}-${period.file}${form.personal ? '-with-personal-data' : ''}.csv`;
    const x: Export = {
      id: `x-${Date.now()}`,
      kind: k.id,
      period: period.value,
      file,
      rows: k.rows,
      by: `Just now · you${period.closed ? ' · closed period, same numbers' : ''}`,
      personal: form.personal,
      monthly: form.monthly,
      at: Date.now(),
    };
    const reports = REPORTS.filter((r) => r.kind === k.id);
    update((s) => ({
      exports: [x, ...s.exports],
      lastRun: { ...s.lastRun, ...Object.fromEntries(reports.map((r) => [r.id, 'Today'])) },
    }));
    logAuditEntry({
      action: form.personal ? 'Ran report with personal data' : 'Ran report',
      object: `${k.title} · ${period.value}`,
      reason: form.personal ? form.reason.trim() : form.monthly ? 'Scheduled monthly export' : 'Report run',
      kinds: [],
      details: [
        ['Reports', reports.map((r) => r.name).join(' · ')],
        ['Period', `${period.value}${period.closed ? ' (closed, locked)' : ''}`],
        ['Personal data', form.personal ? 'Included (admin only)' : 'Not included'],
        ['Repeats', form.monthly ? 'Every month, on the 1st' : 'No'],
        ['File', file],
      ],
      links: [{ label: 'Open Reports and exports', to: adminPath('AD21', '?from=system-audit') }],
    });
    setNow(Date.now());
    setForm({ kind: '', period: '', personal: false, reason: '', monthly: false });
    setNote({
      tone: 'success',
      text: `Running ${k.title} for ${period.value}. It’ll be ready in Exports below${form.monthly ? ', and it runs again on the 1st of every month' : ''}. Logged to the System audit log.`,
    });
  };

  const download = (x: Export) =>
    setNote({
      tone: 'info',
      text: `Downloaded ${x.file} (${x.rows.toLocaleString('en-US')} rows${x.personal ? ', with personal data' : ''}). In the prototype no file is saved.`,
    });

  return (
    <AdminPage active="platform" breadcrumb={crumb} title="Reports and exports" subtitle="Finance, operations and vendor reports · closed periods are locked">
      {note && (
        <Banner tone={note.tone} onClose={() => setNote(null)}>
          {note.text}
          {note.tone === 'success' && (
            <>
              {' '}
              <Link to={adminPath('AD16', '?from=reports')}>View in the System audit log</Link>
            </>
          )}
        </Banner>
      )}

      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table hc-ad21-table">
          <thead>
            <tr>
              <th scope="col">Report</th>
              <th scope="col">Period</th>
              <th scope="col">Locked</th>
              <th scope="col">Last run</th>
            </tr>
          </thead>
          <tbody>
            {REPORTS.map((r) => {
              const p = periodByShort(r.period);
              const selected = form.kind === r.kind && form.period === p?.value;
              return (
                <tr key={r.id} className={selected ? 'is-current' : undefined}>
                  <th scope="row">
                    <button
                      type="button"
                      className="hc-support-table__select hc-ad21-title"
                      aria-pressed={selected}
                      onClick={() => {
                        setForm({ ...form, kind: r.kind, period: p?.value ?? '' });
                        setReasonError(false);
                      }}
                    >
                      {r.name}
                    </button>
                  </th>
                  <td className="hc-admin-nowrap">{r.period}</td>
                  <td className="hc-admin-nowrap">{r.locked ? 'Yes' : 'No'}</td>
                  <td className="hc-admin-nowrap">{state.lastRun[r.id] ?? r.lastRun}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Card gap={3}>
        <h2 className="hc-large-bold" id="hc-ad21-run">
          Run a report
          <RequiredMark />
        </h2>
        <div role="radiogroup" aria-labelledby="hc-ad21-run" className="hc-support__grid2 hc-ad21-options">
          {KINDS.map((k) => (
            <OptionCard
              key={k.id}
              title={k.title}
              description={k.description}
              icon={k.icon}
              selected={form.kind === k.id}
              onClick={() => setForm({ ...form, kind: k.id })}
            />
          ))}
        </div>
        <Select
          label="Period" required
          placeholder="Choose a period"
          options={PERIODS.map((p) => ({ value: p.value, label: p.value }))}
          value={form.period}
          onValueChange={(v) => setForm({ ...form, period: v })}
          helper={period?.closed ? `${period.value} is closed and locked: a re-run gives the same numbers.` : undefined}
        />
        <Switch
          label={
            <span className="hc-ad21-switch">
              <span className="hc-medium-semibold">Include personal data</span>
              <span className="hc-small hc-muted">Admin only · reason required · logged</span>
            </span>
          }
          switchPosition="end"
          checked={form.personal}
          onCheckedChange={(personal) => {
            setForm({ ...form, personal, reason: personal ? form.reason : '' });
            setReasonError(false);
          }}
        />
        {form.personal && (
          <Input
            label="Reason" required
            placeholder="Why this export needs names, emails and addresses"
            value={form.reason}
            onValueChange={(reason) => {
              setForm({ ...form, reason });
              setReasonError(false);
            }}
            error={reasonError ? 'Add a reason to include personal data' : undefined}
          />
        )}
        <Switch
          label={
            <span className="hc-ad21-switch">
              <span className="hc-medium-semibold">Repeat every month</span>
              <span className="hc-small hc-muted">Runs on the 1st for the month before · lands in Exports</span>
            </span>
          }
          switchPosition="end"
          checked={form.monthly}
          onCheckedChange={(monthly) => setForm({ ...form, monthly })}
        />
        <div className="hc-ad21-actions">
          {!ready && <p className="hc-small hc-muted">{!form.kind ? 'Choose a report.' : !period ? 'Choose a period.' : 'Add a reason.'}</p>}
          <Button disabled={!ready} onClick={run}>
            Run report
          </Button>
        </div>
      </Card>
      <p className="hc-small hc-muted hc-ad21-foot">A re-run of a closed period gives the same numbers; corrections are new adjustment lines.</p>
      <p className="hc-small hc-muted hc-ad21-partners">
        Reports for partners are on{' '}
        <Link className="hc-link" to={adminPath('AD34', '?from=reports')}>
          Partner programs
        </Link>
        .
      </p>

      <section className="hc-ad21-exports" aria-labelledby="hc-ad21-exports">
        <h2 id="hc-ad21-exports" className="hc-large-bold">
          Exports · {exports.length}
        </h2>
        <div className="hc-support-table-wrap">
          <table className="hc-support-table hc-admin-table hc-ad21-table">
            <thead>
              <tr>
                <th scope="col">Export</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="hc-visually-hidden">Download</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {exports.map((x) => {
                const ok = isReady(x, now);
                const k = kindById(x.kind);
                return (
                  <tr key={x.id}>
                    <th scope="row">
                      <span className="hc-admin-cell">
                        <span>
                          {x.label ?? k.title} · {x.period}
                        </span>
                        <span className="hc-small hc-muted">
                          {x.by}
                          {x.personal ? ' · with personal data' : ''}
                          {x.monthly ? ' · repeats monthly, next Dec 1' : ''}
                        </span>
                      </span>
                    </th>
                    <td className="hc-admin-nowrap">
                      <StatusPill label={ok ? 'Ready' : 'Running'} tone={ok ? 'success' : 'info'} />
                    </td>
                    <td className="hc-admin-nowrap">
                      <Button size="small" variant="secondary" disabled={!ok} onClick={() => download(x)}>
                        Download
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </AdminPage>
  );
}
