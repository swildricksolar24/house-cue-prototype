import { Fragment, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import { AUDIT_KINDS, GUIDE_CREDIT_ID, useAuditLog, type AuditEntry, type AuditKind } from './_audit-data';
import { personById } from './_people-data';
import './AD16-system-audit-log.css';

type Filter = 'all' | AuditKind;

/** The detail's heading: the action without its bracket ("View as user (12 min)" → "View as user") */
const heading = (e: AuditEntry) => `${e.action.replace(/ \(.*\)$/, '')} · entry ${e.id}`;

/** The detail rows: Figma's own rows for the guide credit entry, else staff, time, object, the entry's rows, reason */
function detailRows(e: AuditEntry): [string, string][] {
  if (e.details.some(([k]) => k === 'Timestamp')) return e.details;
  return [['Staff', `${e.name}, ${e.staff}`], ['Timestamp', e.stamp], ['Object', e.object], ...e.details, ['Reason', e.reason]];
}

/**
 * AD16 System audit log — Figma web 215:6596 (J4 Admin) with the branch 303:12863 "Guide credit removed"
 * (?state=guide-credit). Who changed what, and when, across the console. Nav: Platform, as Figma highlights.
 * Review change (redesign for the ~726px content column): Figma's five columns (Time 140, Staff 190, Action 190,
 * Object 220, Reason) become four: Object moves to a muted line under the Action, and the staff member's name sits
 * under their role (Figma: the role alone, "Admin", "Senior", "Super-admin").
 * Review change: Figma draws the guide credit entry as a card under the table (branch 303:12863). Here every entry
 * opens under its own row (click the time) with the same rows (staff, timestamp, object, what changed, reason) and its
 * links; the guide credit entry keeps Figma's rows, footnote and buttons (Open suggestion GS-0418 → AD41, Open fraud
 * case → AD26 RC-0142). ?state=guide-credit opens the log with that entry selected and open; approving GS-0418 on AD41
 * logs it too (then by you, "Just now"), and AD41's banner opens it here.
 * Review change: Figma draws four rows; ten more fill the log so every chip has entries (kill switch, more View as user
 * sessions, a payout release, roles, prices). What the admin does on this visit is listed first, by you, "Just now":
 * fee changes saved on AD17, payout releases and holds on AD08, account changes on AD02 / AD26 (suspend, remove,
 * reinstate), the RC-0142 cluster decision and AD41's guide decisions.
 * Review change: the chips count their entries (Figma: labels only), and a Care Library chip is added for the Care
 * Library audit log button on AD41 (?filter=care-library). Search (staff, action, object, reason, entry ID, the entry's details) and a Staff
 * menu sit above the chips (Figma: chips only), since the subtitle promises every staff action.
 * Review change: from AD17 (?from=fees) the Pricing chip is picked; from View as user (?from=view-as&user=<id>) the log
 * shows that person's View as user sessions, with a banner and Show all entries.
 * Review change: Export (Figma: a muted secondary button with no destination) says what it exported (the entries in
 * view); nothing downloads in the prototype.
 * Review change: the Export banner links to Reports and exports (AD21, ?from=system-audit), whose breadcrumb parent Figma draws as this page.
 */
export default function SystemAuditLog(_: ScreenProps) {
  const [params] = useSearchParams();
  // A new ?state= / ?user= / ?filter= (the prototype bar, another page) starts the log over
  return <Log key={['state', 'user', 'filter', 'from', 'entry'].map((k) => params.get(k) ?? '').join('|')} />;
}

function Log() {
  const [params] = useSearchParams();
  const branch = params.get('state') === 'guide-credit';
  const entries = useAuditLog(branch);
  const crumb = useAdminCrumb('System audit log');

  const askedFilter = params.get('filter') as Filter | null;
  const startFilter: Filter =
    askedFilter && AUDIT_KINDS.some((k) => k.key === askedFilter)
      ? askedFilter
      : params.get('from') === 'fees'
        ? 'pricing'
        : params.get('user')
          ? 'view-as'
          : 'all';
  const [filter, setFilter] = useState<Filter>(startFilter);
  const [userId, setUserId] = useState<string | null>(params.get('user'));
  const [query, setQuery] = useState('');
  const [staff, setStaff] = useState('all');
  const [open, setOpen] = useState<string | null>(params.get('entry') ?? (branch ? GUIDE_CREDIT_ID : null));
  const [note, setNote] = useState<string | null>(null);

  const person = userId ? personById(userId) : undefined;
  // A person's View as user sessions (from AD27), else everything
  const base = useMemo(() => (userId ? entries.filter((e) => e.kinds.includes('view-as') && e.personId === userId) : entries), [entries, userId]);
  const count = (f: Filter) => (f === 'all' ? base.length : base.filter((e) => e.kinds.includes(f)).length);
  const staffRoles = [...new Set(entries.map((e) => e.staff))];
  const q = query.trim().toLowerCase();
  const rows = base.filter(
    (e) =>
      (filter === 'all' || e.kinds.includes(filter)) &&
      (staff === 'all' || e.staff === staff) &&
      (!q || [e.id, e.staff, e.name, e.action, e.object, e.reason, ...e.details.map(([, v]) => v)].some((s) => s.toLowerCase().includes(q))),
  );

  const clear = () => {
    setFilter('all');
    setQuery('');
    setStaff('all');
  };

  return (
    <AdminPage
      active="platform"
      breadcrumb={crumb}
      title="System audit log"
      subtitle="Who changed what, and when, across the console"
      actions={
        <Button variant="secondary" onClick={() => setNote(`Exported ${rows.length} ${rows.length === 1 ? 'entry' : 'entries'} (the entries in view) as a CSV file.`)}>
          Export
        </Button>
      }
    >
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note}{' '}
          <Link to={adminPath('AD21', '?from=system-audit')}>Run a full report in Reports and exports</Link>
        </Banner>
      )}

      {userId && (
        <Banner tone="info" title={`View as user sessions for ${person?.name ?? 'this account'}`}>
          <span className="hc-ad16-banner">
            <span>Every session is logged with who opened it, why and for how long.</span>
            <Button size="small" variant="secondary" onClick={() => { setUserId(null); setFilter('all'); }}>
              Show all entries
            </Button>
          </span>
        </Banner>
      )}

      <div className="hc-ad16-find">
        <Input label="Search" hideLabel type="search" placeholder="Search staff, action, object, reason or entry ID" value={query} onValueChange={setQuery} />
        <Select
          label="Staff"
          hideLabel
          placeholder=""
          options={[{ value: 'all', label: 'All staff' }, ...staffRoles.map((r) => ({ value: r, label: r }))]}
          value={staff}
          onValueChange={setStaff}
        />
      </div>

      <ChipGroup aria-label="Filter the audit log">
        <Chip selected={filter === 'all'} onClick={() => setFilter('all')}>
          All · {count('all')}
        </Chip>
        {AUDIT_KINDS.map((k) => (
          <Chip key={k.key} selected={filter === k.key} onClick={() => setFilter(k.key)}>
            {k.label} · {count(k.key)}
          </Chip>
        ))}
      </ChipGroup>

      {rows.length === 0 ? (
        userId && base.length === 0 ? (
          <StateBlock
            title="No View as user sessions yet"
            body={`Nobody has viewed the app as ${person?.name ?? 'this account'} yet.`}
            actionLabel="Show all entries"
            onAction={() => {
              setUserId(null);
              setFilter('all');
            }}
          />
        ) : (
          <StateBlock title="No entries match" body="Try another search, staff member or filter." actionLabel="Clear filters" onAction={clear} />
        )
      ) : (
        <div className="hc-support-table-wrap">
          <table className="hc-support-table hc-admin-table hc-ad16-table">
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col">Staff</th>
                <th scope="col">Action</th>
                <th scope="col">Reason</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => {
                const expanded = open === e.id;
                return (
                  <Fragment key={e.id}>
                    <tr className={expanded ? 'is-current' : undefined}>
                      <th scope="row" className="hc-admin-nowrap">
                        <button
                          type="button"
                          className="hc-support-table__select hc-ad16-time"
                          aria-expanded={expanded}
                          aria-controls={`hc-ad16-${e.id}`}
                          onClick={() => setOpen(expanded ? null : e.id)}
                        >
                          {e.time}
                        </button>
                      </th>
                      <td>
                        <span className="hc-admin-cell">
                          <span>{e.staff}</span>
                          <span className="hc-small hc-muted">{e.name}</span>
                        </span>
                      </td>
                      <td>
                        <span className="hc-admin-cell">
                          <span>{e.action}</span>
                          <span className="hc-small hc-muted">{e.object}</span>
                        </span>
                      </td>
                      <td>{e.reason}</td>
                    </tr>
                    {expanded && (
                      <tr id={`hc-ad16-${e.id}`} className="hc-ad16-detail is-current">
                        <td colSpan={4}>
                          <div className="hc-ad16-detail__body">
                            <div className="hc-ad16-detail__head">
                              <h2 className="hc-large-bold">{heading(e)}</h2>
                              {e.tag && <StatusPill label={e.tag.label} tone={e.tag.tone} />}
                            </div>
                            <dl className="hc-support-kv">
                              {detailRows(e).map(([k, v]) => (
                                <div key={k}>
                                  <dt>{k}</dt>
                                  <dd>{v}</dd>
                                </div>
                              ))}
                            </dl>
                            {e.note && <p className="hc-small hc-muted">{e.note}</p>}
                            {e.links.length > 0 && (
                              <div className="hc-support-actions">
                                {e.links.map((l) => (
                                  <Button key={l.label} size="small" variant={l.link ? 'link' : 'secondary'} to={l.to}>
                                    {l.label}
                                  </Button>
                                ))}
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
      )}
    </AdminPage>
  );
}
