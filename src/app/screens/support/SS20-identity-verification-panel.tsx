import { useState } from 'react';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Input } from '../../../components/Input/Input';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { SupportPage, useCrumb } from './_console';
import { escalateTicket, resolveTicket, setMark, useSupportState } from './_support-data';

const ITEMS: { item: string; provided: string; record: string; match: boolean }[] = [
  { item: 'Name', provided: 'Pat L.', record: 'Pat L.', match: true },
  { item: 'Home address', provided: '2218 W Palm Ln', record: '2218 W Palm Ln, Phoenix', match: true },
  { item: 'Last payment', provided: '$189', record: '$189 · Jun 12', match: true },
  { item: 'Recent job', provided: 'Water heater', record: 'AC repair, Jun 12', match: false },
];
const NEEDED = 3;

/**
 * SS20 Identity verification panel (on SS04) — Figma web 214:3221 (J3 Support, SW6). Ticket #48190: the homeowner lost
 * their email and phone. What they gave on C52 against the record; at least 3 of 4 must match, then a senior sets a new
 * verified email and recovery phone and restores access (the ticket resolves as Account recovered). Not verified keeps
 * the account locked and tells the homeowner. Opened from Ticket detail's Identity check (account recovery tickets).
 * The email and phone start blank; Support Demo on the helper menu fills them.
 */
export default function IdentityVerificationPanel(_: ScreenProps) {
  const state = useSupportState();
  const outcome = state.marks['identity:48190'];
  const escalated = state.escalated.includes('48190');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const matches = ITEMS.filter((i) => i.match).length;
  const verified = matches >= NEEDED;
  const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
  const phoneOk = phone.replace(/\D/g, '').length === 10;

  useDemoActions(
    outcome
      ? []
      : [
          {
            label: 'Support Demo',
            onClick: () => {
              setEmail('pat.l@example.com');
              setPhone('602-555-0110');
            },
          },
        ],
  );

  return (
    <SupportPage
      active="conversations"
      breadcrumb={useCrumb('Identity verification panel')}
      title="#48190 · Account recovery"
      subtitle="Homeowner lost email and phone · senior verification"
      actions={
        !outcome && (
          <Button variant="secondary" disabled={escalated} onClick={() => escalateTicket('48190')}>
            {escalated ? 'Escalated' : 'Escalate'}
          </Button>
        )
      }
    >
      {outcome === 'restored' && (
        <Banner tone="success" title="Access restored">
          The homeowner can sign in with the new email. The ticket is resolved as Account recovered.
        </Banner>
      )}
      {outcome === 'not-verified' && (
        <Banner tone="warning" title="Not verified">
          The account stays locked. The homeowner is told what didn’t match and can try again with other details.
        </Banner>
      )}
      {escalated && !outcome && <Banner tone="info">Escalated to the senior queue.</Banner>}
      <div className="hc-support__cols">
        <Card className="hc-support__side" gap={2}>
          <h2 className="hc-large-bold">Request</h2>
          <p className="hc-medium">“I lost access to my old email and changed my number.”</p>
          <p className="hc-small hc-muted">Submitted on C52 · Nov 17, 6:12 PM</p>
        </Card>
        <Card className="hc-support__col" gap={3}>
          <h2 className="hc-large-bold">Identity verification</h2>
          <div className="hc-support-table-wrap">
            <table className="hc-support-table">
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col">Provided</th>
                  <th scope="col">Record</th>
                  <th scope="col">Match</th>
                </tr>
              </thead>
              <tbody>
                {ITEMS.map((i) => (
                  <tr key={i.item}>
                    <th scope="row">{i.item}</th>
                    <td>{i.provided}</td>
                    <td>{i.record}</td>
                    <td>
                      <StatusPill label={i.match ? 'Match' : 'No match'} tone={i.match ? 'success' : 'danger'} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="hc-small hc-muted">
            At least {NEEDED} of {ITEMS.length} must match (assumption). {matches} match.
          </p>
          {!outcome && (
            <>
              <div className="hc-support__grid2">
                <Input label="New verified email" required type="email" value={email} onValueChange={setEmail} />
                <Input label="New recovery phone" required type="phone" value={phone} onValueChange={setPhone} />
              </div>
              <div className="hc-support-actions">
                <Button
                  disabled={!verified || !emailOk || !phoneOk}
                  onClick={() => {
                    setMark('identity:48190', 'restored');
                    resolveTicket('48190', 'Account recovered');
                  }}
                >
                  Restore access
                </Button>
                <Button variant="secondary" onClick={() => setMark('identity:48190', 'not-verified')}>
                  Not verified
                </Button>
              </div>
            </>
          )}
        </Card>
      </div>
    </SupportPage>
  );
}
