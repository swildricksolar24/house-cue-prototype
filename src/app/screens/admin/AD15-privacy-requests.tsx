import { Fragment, useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import type { ScreenProps } from '../registry';
import { AdminPage, useAdminCrumb } from './_admin';
import './AD15-privacy-requests.css';

type Status = 'Waiting: open job' | 'Ready to send' | 'Scheduled' | 'Done';
type Req = {
  id: string;
  who: 'Homeowner' | 'Vendor';
  type: 'Deletion' | 'Export' | 'Deactivation';
  source: string;
  due: string;
  /** What the person asked for and when, in the words the support console's Privacy and opt-out log (SS22) uses */
  asked: string;
  status: Status;
  details: [string, string][];
  /** The retention list: what's kept and what's erased (deletions), or what the file holds (exports) */
  notes: { title: string; text: string }[];
};

const REQUESTS: Req[] = [
  {
    id: 'p1',
    who: 'Homeowner',
    type: 'Deletion',
    source: 'Web page (X10)',
    due: 'Dec 6',
    asked: 'Delete account · Nov 17, 6:12 PM',
    status: 'Waiting: open job',
    details: [
      ['Identity', 'Confirmed by email code'],
      ['Open items', '1 job awaiting sign-off'],
      ['Runs when', 'Items settle (expected Nov 23)'],
    ],
    notes: [
      { title: 'Kept (counsel to confirm)', text: 'Jobs, payments, disputes and compliance records, for legal, fraud and tax reasons.' },
      { title: 'Erased', text: 'Profile, homes, documents, messages, agent memory, devices: within 30 days (assumption).' },
    ],
  },
  {
    id: 'p2',
    who: 'Vendor',
    type: 'Export',
    source: 'Support',
    due: 'Dec 1',
    asked: 'Data export · Nov 15, 10:40 AM',
    status: 'Ready to send',
    details: [
      ['Identity', 'Confirmed by phone code'],
      ['Open items', 'None'],
      ['File', 'Built Nov 17 · link lasts 7 days'],
    ],
    notes: [{ title: 'In the file', text: 'Profile, business details, licence and insurance records, quotes, jobs, payouts and messages.' }],
  },
  {
    id: 'p3',
    who: 'Homeowner',
    type: 'Deactivation',
    source: 'Support',
    due: 'Nov 28',
    asked: 'Deactivate account · Nov 14, 3:05 PM',
    status: 'Done',
    details: [
      ['Identity', 'Confirmed in the app'],
      ['Done', 'Nov 18 · sign-in turned off'],
      ['Confirmation', 'Sent Nov 18'],
    ],
    notes: [{ title: 'Kept', text: 'Everything, hidden until the homeowner signs in again or asks for deletion.' }],
  },
];

const TONES: Record<Status, StatusTone> = {
  'Waiting: open job': 'warning',
  'Ready to send': 'success',
  Scheduled: 'info',
  Done: 'success',
};
const FILTERS = ['All', 'Needs action', 'Scheduled', 'Done'] as const;
type Filter = (typeof FILTERS)[number];

/* What the admin did on each request (ran, sent, confirmed), kept for the visit */
type Done = { status?: Status; confirmed?: boolean };
const KEY = 'hc-admin-ad15';
const signal = createSignal();
function useDone() {
  signal.useChanges();
  return loadJson<Record<string, Done>>('session', KEY, {});
}
function setDone(id: string, patch: Done) {
  const all = loadJson<Record<string, Done>>('session', KEY, {});
  all[id] = { ...all[id], ...patch };
  saveJson('session', KEY, all);
  signal.emit();
}

/**
 * AD15 Privacy requests — Figma web 215:1286 (J4 Admin, Queues, AW22). Exports, deactivations and deletions the app
 * could not complete, with the retention list. The support console routes deletions here (SS22 "Routed to AD15"). Nav:
 * Platform, as Figma highlights it.
 * Review change (redesign, for the ~726px content column): Figma draws the table with the selected request in a 440px
 * card beside it. Here a request opens under its own row (the first starts open, as drawn): the facts on the left, the
 * retention list (Kept, Erased) on the right, then the buttons.
 * Review change: each request shows what was asked and when under it, in the support console's words (Delete account,
 * Data export), so both consoles name the same request the same way.
 * Review change: filter chips with counts (not in Figma): All · Needs action · Scheduled · Done; All is the drawn table.
 * Review change: the buttons do something. Run deletion asks first (erased data can't come back), then the request is
 * Scheduled to run when its open job settles. Send confirmation tells the person what is erased and kept, and the
 * button becomes Confirmation sent. Figma draws only the deletion; the export gets Send export (it becomes Done), and
 * the finished deactivation shows its facts with nothing to do. A banner says what happened. Decisions last for the visit.
 */
export default function PrivacyRequests(_: ScreenProps) {
  const done = useDone();
  const [filter, setFilter] = useState<Filter>('All');
  const [open, setOpen] = useState<string | null | undefined>(undefined);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const all = REQUESTS.map((r) => ({ ...r, status: done[r.id]?.status ?? r.status, confirmed: !!done[r.id]?.confirmed }));
  const matches = (r: (typeof all)[number], f: Filter) =>
    f === 'All' ? true : f === 'Needs action' ? r.status === 'Waiting: open job' || r.status === 'Ready to send' : r.status === f;
  const rows = all.filter((r) => matches(r, filter));
  // The first request starts open, as Figma shows it beside the table; closing it leaves all closed
  const openId = open === undefined ? rows[0]?.id : open;

  return (
    <AdminPage
      active="platform"
      breadcrumb={useAdminCrumb('Privacy requests')}
      title="Privacy requests"
      subtitle="Exports, deactivations and deletions the app could not complete · with the retention list"
    >
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note}
        </Banner>
      )}
      <ChipGroup aria-label="Filter privacy requests">
        {FILTERS.map((f) => (
          <Chip
            key={f}
            size="small"
            selected={filter === f}
            onClick={() => {
              setFilter(f);
              setOpen(undefined);
              setConfirming(null);
            }}
          >
            {f} · {all.filter((r) => matches(r, f)).length}
          </Chip>
        ))}
      </ChipGroup>

      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table">
          <thead>
            <tr>
              <th scope="col">Request</th>
              <th scope="col">Type</th>
              <th scope="col">Source</th>
              <th scope="col">Legal due</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const expanded = r.id === openId;
              const details: [string, string][] =
                r.type === 'Deletion' ? [...r.details, ['Confirmation', r.confirmed ? 'Sent just now' : 'Not sent']] : r.details;
              return (
                <Fragment key={r.id}>
                  <tr className={expanded ? 'is-current' : undefined}>
                    <th scope="row">
                      <button
                        type="button"
                        className="hc-support-table__link hc-support-table__select hc-admin-cell"
                        aria-expanded={expanded}
                        aria-controls={`hc-ad15-${r.id}`}
                        onClick={() => {
                          setOpen(expanded ? null : r.id);
                          setConfirming(null);
                        }}
                      >
                        <span>{r.who}</span>
                        <span className="hc-small hc-muted">{r.asked}</span>
                      </button>
                    </th>
                    <td>{r.type}</td>
                    <td>{r.source}</td>
                    <td className="hc-admin-nowrap">{r.due}</td>
                    <td>
                      <StatusPill label={r.status} tone={TONES[r.status]} />
                    </td>
                  </tr>
                  {expanded && (
                    <tr id={`hc-ad15-${r.id}`} className="hc-ad15-detail is-current">
                      <td colSpan={5}>
                        <div className="hc-ad15-detail__body">
                          <h2 className="hc-large-bold">
                            {r.type} · {r.who}
                          </h2>
                          <div className="hc-support__grid2">
                            <dl className="hc-support-kv">
                              {details.map(([k, v]) => (
                                <div key={k}>
                                  <dt>{k}</dt>
                                  <dd>{v}</dd>
                                </div>
                              ))}
                            </dl>
                            <div className="hc-ad15-notes">
                              {r.notes.map((n) => (
                                <div key={n.title}>
                                  <h3 className="hc-medium-semibold">{n.title}</h3>
                                  <p className="hc-small hc-muted">{n.text}</p>
                                </div>
                              ))}
                            </div>
                          </div>

                          {r.type === 'Deletion' && confirming === r.id && (
                            <Banner tone="warning" title="Run the deletion?">
                              It runs when the open job settles. Erased data can’t be brought back; the kept records stay.
                            </Banner>
                          )}
                          {r.type === 'Deletion' && confirming === r.id ? (
                            <div className="hc-support-actions">
                              <Button
                                size="small"
                                variant="destructive"
                                onClick={() => {
                                  setDone(r.id, { status: 'Scheduled' });
                                  setConfirming(null);
                                  setNote(`Deletion scheduled for the ${r.who.toLowerCase()}: it runs when the open job settles (expected Nov 23).`);
                                }}
                              >
                                Run deletion
                              </Button>
                              <Button size="small" variant="secondary" onClick={() => setConfirming(null)}>
                                Cancel
                              </Button>
                            </div>
                          ) : r.type === 'Deletion' ? (
                            <div className="hc-support-actions">
                              <Button size="small" disabled={r.status === 'Scheduled'} onClick={() => setConfirming(r.id)}>
                                {r.status === 'Scheduled' ? 'Deletion scheduled' : 'Run deletion'}
                              </Button>
                              <Button
                                size="small"
                                variant="secondary"
                                disabled={r.confirmed}
                                onClick={() => {
                                  setDone(r.id, { confirmed: true });
                                  setNote(`Confirmation sent to the ${r.who.toLowerCase()}: what is erased, what is kept and when.`);
                                }}
                              >
                                {r.confirmed ? 'Confirmation sent' : 'Send confirmation'}
                              </Button>
                            </div>
                          ) : r.type === 'Export' && r.status !== 'Done' ? (
                            <div className="hc-support-actions">
                              <Button
                                size="small"
                                onClick={() => {
                                  setDone(r.id, { status: 'Done' });
                                  setNote(`Export sent to the ${r.who.toLowerCase()}: the download link lasts 7 days.`);
                                }}
                              >
                                Send export
                              </Button>
                            </div>
                          ) : (
                            <p className="hc-small hc-muted">Done. Nothing left to do.</p>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            {!rows.length && (
              <tr>
                <td colSpan={5} className="hc-muted">
                  No requests here.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </AdminPage>
  );
}
