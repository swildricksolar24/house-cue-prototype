import { Fragment, useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Input } from '../../../components/Input/Input';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import { connectProvider, disconnectProvider, testProvider, useProviders, type ProviderNow } from './_platform-data';
import './AD30-provider-connections.css';

/**
 * AD30 Provider connections — Figma web 215:113 (J4 Admin, AW1). Credentials, test calls and status for every outside
 * service: the six providers (Provider · Used for · Status · Last test · Test), then Payments settings. Nav: Platform.
 * Test runs a test call (Last test becomes now). The connection state is kept for the session (_platform-data.ts), so
 * the Operations overview (AD01) shows a provider that's been disconnected as an alert.
 * Review change (fit to the content column): "Used for" sits as a muted line under the provider's name (Figma: its own
 * column); tiles above the table count Connected, Needs attention and Not connected (Figma: none).
 * Review change: a provider's row opens under itself (click its name): the credential on file and who owns it, and
 * Disconnect, which asks before it disconnects; a disconnected provider shows "Not connected" (danger), can't be
 * tested, and opens with an API key field (blank; Admin Demo on the helper menu fills it) and Connect (Figma draws
 * only connected providers, with Test).
 * Review change: Payments settings is full width (Figma: 560px) and follows the payments platform: disconnected,
 * Instant payout reads "Paused" and Chargeback webhook "Stopped".
 * Review change: "Done" in the header opens the Operations overview (AD01), whose breadcrumb returns here, as Figma's
 * AD01 draws it (Provider connections / Operations overview). Figma has no button; the setup ends here.
 * Review change: the breadcrumb is Admin / Provider connections (Figma: Staff sign-in / Provider connections; the
 * bootstrap that leads here is a one-time page with no breadcrumb of its own).
 */
export default function ProviderConnections(_: ScreenProps) {
  const providers = useProviders();
  const [open, setOpen] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [keyInput, setKeyInput] = useState('');
  const [note, setNote] = useState<{ tone: 'success' | 'warning'; text: string } | null>(null);

  const openRow = providers.find((p) => p.id === open);
  useDemoActions(openRow && !openRow.connected ? [{ label: 'Admin Demo', onClick: () => setKeyInput('live_key_7Q4M2KXA9PLD') }] : []);

  const connected = providers.filter((p) => p.connected);
  const ok = connected.filter((p) => p.tone === 'success').length;
  const attention = connected.length - ok;
  const off = providers.length - connected.length;
  const payments = providers.find((p) => p.id === 'payments')!;

  const toggle = (p: ProviderNow) => {
    setOpen(open === p.id ? null : p.id);
    setConfirming(null);
    setKeyInput('');
  };
  const test = (p: ProviderNow) => {
    testProvider(p.id);
    setNote({ tone: 'success', text: `Test call passed: ${p.name}.` });
  };
  const disconnect = (p: ProviderNow) => {
    disconnectProvider(p.id);
    setConfirming(null);
    setNote({ tone: 'warning', text: `${p.name} disconnected. What it's used for is off until it's connected again.` });
  };
  const connect = (p: ProviderNow) => {
    connectProvider(p.id);
    setKeyInput('');
    setOpen(null);
    setNote({ tone: 'success', text: `${p.name} connected and tested.` });
  };

  return (
    <AdminPage
      active="platform"
      breadcrumb={useAdminCrumb('Provider connections')}
      title="Provider connections"
      subtitle="Credentials, test calls and status for every outside service"
      actions={<Button to={adminPath('AD01', '?from=connections')}>Done</Button>}
    >
      <div className="hc-support__grid3">
        <StatTile label="Connected" value={ok} meta="Working normally" />
        <StatTile label="Needs attention" value={attention} meta="Connected, waiting on approval or manual" />
        <StatTile label="Not connected" value={off} meta={off ? 'Features that use them are off' : 'Every provider is on'} />
      </div>

      {note && (
        <Banner tone={note.tone} onClose={() => setNote(null)}>
          {note.text}
        </Banner>
      )}

      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table">
          <thead>
            <tr>
              <th scope="col">Provider</th>
              <th scope="col">Status</th>
              <th scope="col">Last test</th>
              <th scope="col">
                <span className="hc-visually-hidden">Test</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {providers.map((p) => {
              const expanded = p.id === open;
              return (
                <Fragment key={p.id}>
                  <tr className={expanded ? 'is-current' : undefined}>
                    <th scope="row">
                      <button
                        type="button"
                        className="hc-support-table__link hc-support-table__select hc-admin-cell"
                        aria-expanded={expanded}
                        aria-controls={`hc-ad30-${p.id}`}
                        onClick={() => toggle(p)}
                      >
                        <span>{p.name}</span>
                        <span className="hc-small hc-muted">{p.usedFor}</span>
                      </button>
                    </th>
                    <td>
                      <StatusPill label={p.status} tone={p.tone} />
                    </td>
                    <td className="hc-admin-nowrap">{p.lastTest}</td>
                    <td className="hc-ad30-test">
                      <Button size="small" variant="secondary" disabled={!p.connected} onClick={() => test(p)}>
                        Test
                      </Button>
                    </td>
                  </tr>
                  {expanded && (
                    <tr id={`hc-ad30-${p.id}`} className="hc-ad30-detail is-current">
                      <td colSpan={4}>
                        <div className="hc-ad30-detail__body">
                          <dl className="hc-ad30-detail__facts">
                            <div>
                              <dt className="hc-small hc-muted">Credential</dt>
                              <dd className="hc-medium">{p.connected ? p.key : 'None on file'}</dd>
                            </div>
                            <div>
                              <dt className="hc-small hc-muted">Owner</dt>
                              <dd className="hc-medium">{p.owner}</dd>
                            </div>
                            <div>
                              <dt className="hc-small hc-muted">Used for</dt>
                              <dd className="hc-medium">{p.usedFor}</dd>
                            </div>
                          </dl>
                          {p.connected ? (
                            confirming === p.id ? (
                              <div className="hc-ad30-detail__act">
                                <p className="hc-medium">
                                  Disconnect {p.name}? What it's used for stops until someone connects it again.
                                </p>
                                <div className="hc-support-actions">
                                  <Button size="small" variant="destructive" onClick={() => disconnect(p)}>
                                    Disconnect
                                  </Button>
                                  <Button size="small" variant="secondary" onClick={() => setConfirming(null)}>
                                    Cancel
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <div className="hc-support-actions">
                                <Button size="small" variant="secondary" onClick={() => setConfirming(p.id)}>
                                  Disconnect
                                </Button>
                              </div>
                            )
                          ) : (
                            <form
                              className="hc-ad30-connect"
                              onSubmit={(e) => {
                                e.preventDefault();
                                connect(p);
                              }}
                            >
                              <Input
                                label="API key" required
                                type="password"
                                value={keyInput}
                                onValueChange={setKeyInput}
                                helper="From the provider's dashboard. HouseCue stores it encrypted."
                              />
                              <Button type="submit" size="small" disabled={!keyInput.trim()}>
                                Connect
                              </Button>
                            </form>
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

      <Card gap={3}>
        <h2 className="hc-large-bold">Payments settings</h2>
        <dl className="hc-support-kv">
          <div>
            <dt>Holdback</dt>
            <dd>10% for 30 days (Preferred waived)</dd>
          </div>
          <div>
            <dt>Sign-off auto-approve</dt>
            <dd>72 hours</dd>
          </div>
          <div>
            <dt>Instant payout</dt>
            <dd>{payments.connected ? 'On · 2.5%' : 'Paused'}</dd>
          </div>
          <div>
            <dt>Chargeback webhook</dt>
            <dd>{payments.connected ? 'Receiving' : 'Stopped'}</dd>
          </div>
        </dl>
      </Card>
    </AdminPage>
  );
}
