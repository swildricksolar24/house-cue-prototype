import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Select } from '../../../components/Select/Select';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { NEXT_BATCH, SupportPage, supportPath, ticketPath, useCrumb } from './_console';
import { TABS } from './SS06-customer-360';

type Row = { type: string; person: string; source: string; time: string; status: string; tone: StatusTone };

const ROWS: Row[] = [
  { type: 'Delete account', person: 'Homeowner', source: 'Web page (X10)', time: 'Nov 17, 6:12 PM', status: 'Routed to AD15', tone: 'warning' },
  { type: 'AI-call opt-out', person: 'Contacted vendor', source: 'Phone reply', time: 'Nov 16, 2:40 PM', status: 'Logged', tone: 'neutral' },
  { type: 'Data export', person: 'Homeowner', source: 'Ticket #47002', time: 'Nov 2', status: 'Done in app', tone: 'success' },
];
const TYPES = ['AI-call opt-out', 'Marketing opt-out', 'Data export', 'Delete account'];
const PEOPLE = ['Homeowner', 'Household member', 'Contacted vendor'];
const SOURCES = ['Phone reply', 'Ticket #48213', 'Email', 'Web page (X10)'];

/**
 * SS22 Privacy and opt-out log — Figma web 214:1885 (J3 Support, SW19). Customer 360's Privacy and opt-outs tab: every
 * opt-out and privacy request for this homeowner, and how to help. The other tabs go back to Customer 360 (SS06).
 * Log an opt-out opens a short form under the header (review change: Figma has the button only); it starts blank (Support
 * Demo on the helper menu fills it) and adds a row. Deletions are routed to the admins (AD15 in the admin console).
 */
export default function PrivacyAndOptOutLog(_: ScreenProps) {
  const navigate = useNavigate();
  const [rows, setRows] = useState(ROWS);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ type: '', person: '', source: '' });
  const [logged, setLogged] = useState<string | null>(null);
  const ready = form.type && form.person && form.source;

  useDemoActions(open ? [{ label: 'Support Demo', onClick: () => setForm({ type: TYPES[0], person: PEOPLE[2], source: SOURCES[0] }) }] : []);

  return (
    <SupportPage
      active="people"
      breadcrumb={useCrumb('Privacy and opt-out log')}
      title="Customer 360 · Homeowner"
      subtitle="Privacy and opt-outs tab"
      actions={
        <>
          <Button variant="secondary" disabled title={NEXT_BATCH}>
            View as user
          </Button>
          <Button onClick={() => setOpen(true)} disabled={open}>
            Log an opt-out
          </Button>
        </>
      }
    >
      <div className="hc-support-tabs" role="tablist" aria-label="Record sections">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            className="hc-support-tabs__tab hc-focus-ring"
            aria-selected={t === 'Privacy and opt-outs'}
            onClick={() => t !== 'Privacy and opt-outs' && navigate(supportPath('SS06', `?tab=${encodeURIComponent(t)}`))}
          >
            {t}
          </button>
        ))}
      </div>
      {logged && (
        <Banner tone="success" onClose={() => setLogged(null)}>
          {logged}
        </Banner>
      )}
      {open && (
        <Card gap={3}>
          <h2 className="hc-large-bold">Log an opt-out</h2>
          <div className="hc-support__grid3">
            <Select label="Type" required value={form.type} onValueChange={(v) => setForm({ ...form, type: v })} options={TYPES.map((v) => ({ value: v, label: v }))} />
            <Select label="Person" required value={form.person} onValueChange={(v) => setForm({ ...form, person: v })} options={PEOPLE.map((v) => ({ value: v, label: v }))} />
            <Select label="Source" required value={form.source} onValueChange={(v) => setForm({ ...form, source: v })} options={SOURCES.map((v) => ({ value: v, label: v }))} />
          </div>
          <div className="hc-support-actions">
            <Button
              disabled={!ready}
              onClick={() => {
                const routed = form.type === 'Delete account';
                setRows([{ ...form, time: 'Just now', status: routed ? 'Routed to AD15' : 'Logged', tone: routed ? 'warning' : 'neutral' }, ...rows]);
                setLogged(routed ? 'Logged and routed to the admins (AD15) to finish the deletion.' : `${form.type} logged.`);
                setForm({ type: '', person: '', source: '' });
                setOpen(false);
              }}
            >
              Log it
            </Button>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </Card>
      )}
      <div className="hc-support-table-wrap">
        <table className="hc-support-table">
          <thead>
            <tr>
              <th scope="col">Type</th>
              <th scope="col">Person</th>
              <th scope="col">Source</th>
              <th scope="col">Time</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <th scope="row">{r.type}</th>
                <td>{r.person}</td>
                <td>{r.source.startsWith('Ticket #48213') ? <Link to={ticketPath('48213', 'privacy')}>{r.source}</Link> : r.source}</td>
                <td>{r.time}</td>
                <td>
                  <StatusPill label={r.status} tone={r.tone} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Card gap={2}>
        <h2 className="hc-large-bold">How to help</h2>
        <p className="hc-medium">
          Point users to Delete account in the app (C76, V56) or the web page (X10), and explain what is erased and what is
          kept. Route what they can’t finish to AD15.
        </p>
      </Card>
    </SupportPage>
  );
}
