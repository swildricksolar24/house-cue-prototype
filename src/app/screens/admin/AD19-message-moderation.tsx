import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { createSignal, loadJson, saveJson } from '../../prototype/store';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import './AD19-message-moderation.css';

type Outcome = 'fraud' | 'removed' | 'kept';
type Msg = { from: string; side: 'left' | 'right'; text: string; flagged?: boolean };
type Flag = {
  id: string;
  /** The table's Message cell, as drawn */
  quote: string;
  reason: string;
  /** Who flagged it: Auto (the filter) or the person who reported it */
  source: string;
  age: string;
  /** The open row's title, e.g. "Off-app payment · job J-20977" */
  title: string;
  /** Who sent it, and their history */
  sender: string;
  thread: Msg[];
};

const FLAGS: Flag[] = [
  {
    id: 'm1',
    quote: '“Pay me on Zelle, skip the app”',
    reason: 'Off-app payment',
    source: 'Auto',
    age: '2h',
    title: 'Off-app payment · job J-20977',
    sender: 'Vendor · Copperwick Pipe Co. · 1 earlier warning',
    thread: [
      { from: 'Clara Clayton · Homeowner', side: 'left', text: 'Thanks for the quote. Is Friday afternoon still good for the faucet?' },
      { from: 'Copperwick Pipe Co. · Vendor', side: 'right', text: 'Friday 1–3 works.' },
      { from: 'Copperwick Pipe Co. · Vendor', side: 'right', text: 'Pay me on Zelle and skip the app fee.', flagged: true },
    ],
  },
  {
    id: 'm2',
    quote: '“You people are useless”',
    reason: 'Abusive',
    source: 'Homeowner',
    age: '5h',
    title: 'Abusive · job J-20941',
    sender: 'Vendor · Mesa Ridge Handyman · no earlier warnings',
    thread: [
      { from: 'George McFly · Homeowner', side: 'left', text: 'Any update on the cabinet hinges? It’s been a week since the visit.' },
      { from: 'Mesa Ridge Handyman · Vendor', side: 'right', text: 'You people are useless. I told you the part is back-ordered.', flagged: true },
    ],
  },
  {
    id: 'm3',
    quote: '“Call me at 520…”',
    reason: 'Contact',
    source: 'Auto',
    age: '1d',
    title: 'Contact · request before booking',
    sender: 'Homeowner · Lorraine Baines · no earlier warnings',
    thread: [
      { from: 'Saguaro Leak Detection · Vendor', side: 'left', text: 'I’d like to see the leak before I quote. When are you home this week?' },
      { from: 'Lorraine Baines · Homeowner', side: 'right', text: 'Call me at 520-555-0163 and we’ll find a time.', flagged: true },
    ],
  },
];

const OUTCOMES: Record<Outcome, { label: string; tone: StatusTone }> = {
  fraud: { label: 'Sent to fraud queue', tone: 'warning' },
  removed: { label: 'Removed', tone: 'danger' },
  kept: { label: 'Kept', tone: 'success' },
};
const FILTERS = ['Flagged', 'Sent to fraud queue', 'Removed', 'Kept'] as const;
type Filter = (typeof FILTERS)[number];

/* What was decided on each flag, kept for the visit (so it survives a trip to the fraud queue and back) */
const KEY = 'hc-admin-ad19';
const signal = createSignal();
function useOutcomes() {
  signal.useChanges();
  return loadJson<Record<string, Outcome>>('session', KEY, {});
}
function setOutcome(id: string, outcome: Outcome | null) {
  const all = loadJson<Record<string, Outcome>>('session', KEY, {});
  if (outcome) all[id] = outcome;
  else delete all[id];
  saveJson('session', KEY, all);
  signal.emit();
}

/**
 * AD19 Message moderation — Figma web 215:1136 (J4 Admin, Queues, AW13). Flagged message content between homeowners and
 * pros; cases needing action go to the fraud queue (AD26). Nav: Platform, as Figma highlights it.
 * Review change (redesign, for the ~726px content column): Figma draws the table with the selected message in a 440px
 * card beside it and the rule banner under that card. Here the rule banner sits above the table, and a flag opens under
 * its own row (the first starts open, as drawn): the conversation it came from, with the flagged message marked (Figma
 * shows the message alone), who sent it, and Send to fraud queue, Remove and Keep.
 * Review change: the table shows who sent each message under it (Figma: under the quote in the side card).
 * Review change: the actions do something: the flag leaves Flagged and moves to its own filter (chips with counts, not in
 * Figma: Flagged · Sent to fraud queue · Removed · Kept), a banner says what happened (Send to fraud queue links to the
 * fraud queue), and the next flag opens. Remove shows "Removed by HouseCue" in the conversation. A decided flag can be
 * put back with Undo (not in Figma). Decisions last for the visit.
 * Review change: rows 2 and 3 have conversations and senders Figma doesn't draw (invented, like the sample data).
 */
export default function MessageModeration(_: ScreenProps) {
  const outcomes = useOutcomes();
  const [filter, setFilter] = useState<Filter>('Flagged');
  const [open, setOpen] = useState<string | null | undefined>(undefined);
  const [note, setNote] = useState<{ text: string; fraud: boolean } | null>(null);

  const matches = (f: Flag, by: Filter) => {
    const o = outcomes[f.id];
    return by === 'Flagged' ? !o : o ? OUTCOMES[o].label === by : false;
  };
  const rows = FLAGS.filter((f) => matches(f, filter));
  // The first flag starts open, as Figma shows it beside the table; closing it leaves all closed
  const openId = open === undefined ? rows[0]?.id : open;

  const decide = (f: Flag, o: Outcome) => {
    setOutcome(f.id, o);
    const text =
      o === 'fraud'
        ? `Sent to the fraud queue: ${f.quote}.`
        : o === 'removed'
          ? `Removed: ${f.quote}. Both people now see “Removed by HouseCue”.`
          : `Kept: ${f.quote}. It stays in the conversation.`;
    setNote({ text, fraud: o === 'fraud' });
    // Open the next flag still waiting
    setOpen(FLAGS.find((x) => x.id !== f.id && !outcomes[x.id] && matches(x, filter))?.id ?? null);
  };

  return (
    <AdminPage
      active="platform"
      breadcrumb={useAdminCrumb('Message moderation')}
      title="Message moderation"
      subtitle="Flagged message content · cases needing action go to the fraud queue"
    >
      <Banner tone="info">Direct contact before booking is allowed. Only payment outside the app is flagged.</Banner>
      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          {note.text}{' '}
          {note.fraud && <Link to={adminPath('AD26', '?from=messages')}>Open the fraud queue</Link>}
        </Banner>
      )}
      <ChipGroup aria-label="Filter flagged messages">
        {FILTERS.map((f) => (
          <Chip
            key={f}
            size="small"
            selected={filter === f}
            onClick={() => {
              setFilter(f);
              setOpen(undefined);
            }}
          >
            {f} · {FLAGS.filter((x) => matches(x, f)).length}
          </Chip>
        ))}
      </ChipGroup>

      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table">
          <thead>
            <tr>
              <th scope="col">Message</th>
              <th scope="col">Reason</th>
              <th scope="col">Source</th>
              <th scope="col">{filter === 'Flagged' ? 'Age' : 'Outcome'}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((f) => {
              const expanded = f.id === openId;
              const outcome = outcomes[f.id];
              return (
                <Fragment key={f.id}>
                  <tr className={expanded ? 'is-current' : undefined}>
                    <th scope="row">
                      <button
                        type="button"
                        className="hc-support-table__link hc-support-table__select hc-admin-cell"
                        aria-expanded={expanded}
                        aria-controls={`hc-ad19-${f.id}`}
                        onClick={() => setOpen(expanded ? null : f.id)}
                      >
                        <span>{f.quote}</span>
                        <span className="hc-small hc-muted">{f.sender}</span>
                      </button>
                    </th>
                    <td>{f.reason}</td>
                    <td>{f.source}</td>
                    <td className="hc-admin-nowrap">
                      {outcome ? <StatusPill label={OUTCOMES[outcome].label} tone={OUTCOMES[outcome].tone} /> : f.age}
                    </td>
                  </tr>
                  {expanded && (
                    <tr id={`hc-ad19-${f.id}`} className="hc-ad19-detail is-current">
                      <td colSpan={4}>
                        <div className="hc-ad19-detail__body">
                          <h2 className="hc-large-bold">{f.title}</h2>
                          <ol className="hc-support-thread hc-ad19-thread" aria-label="The conversation">
                            {f.thread.map((m, i) => (
                              <li
                                key={i}
                                className={['hc-support-msg', m.side === 'right' && 'hc-ad19-msg--right', m.flagged && 'hc-ad19-msg--flagged']
                                  .filter(Boolean)
                                  .join(' ')}
                              >
                                <span className="hc-small hc-muted">{m.from}</span>
                                {m.flagged && outcome === 'removed' ? (
                                  <p className="hc-support-msg__bubble hc-medium hc-muted hc-ad19-msg__removed">Removed by HouseCue</p>
                                ) : (
                                  <p className="hc-support-msg__bubble hc-medium">{m.text}</p>
                                )}
                                {m.flagged && (
                                  <span className="hc-small hc-ad19-msg__flag">
                                    {f.source === 'Auto' ? 'Flagged automatically' : `Reported by the ${f.source.toLowerCase()}`} · {f.reason}
                                  </span>
                                )}
                              </li>
                            ))}
                          </ol>
                          {outcome ? (
                            <div className="hc-support-actions">
                              {outcome === 'fraud' && (
                                <Button size="small" to={adminPath('AD26', '?from=messages')}>
                                  Open fraud queue
                                </Button>
                              )}
                              <Button
                                size="small"
                                variant="secondary"
                                onClick={() => {
                                  setOutcome(f.id, null);
                                  setNote(null);
                                }}
                              >
                                Undo
                              </Button>
                            </div>
                          ) : (
                            <div className="hc-support-actions">
                              <Button size="small" onClick={() => decide(f, 'fraud')}>
                                Send to fraud queue
                              </Button>
                              <Button size="small" variant="secondary" onClick={() => decide(f, 'removed')}>
                                Remove
                              </Button>
                              <Button size="small" variant="secondary" onClick={() => decide(f, 'kept')}>
                                Keep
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
            {!rows.length && (
              <tr>
                <td colSpan={4} className="hc-muted">
                  {filter === 'Flagged' ? 'No flagged messages waiting.' : `Nothing ${filter.toLowerCase()} yet.`}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </AdminPage>
  );
}
