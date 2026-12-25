import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { RadioList, SupportPage, supportPath, useCrumb } from './_console';
import { setMark, useSupportState } from './_support-data';

type Action = 'warning' | 'suspend' | 'remove';
const ACTION_LABEL: Record<Action, string> = {
  warning: 'Written warning',
  suspend: 'Suspend for a set time',
  remove: 'Remove from the network',
};

/**
 * SS21 Suspension or removal proposal — Figma web 214:3428 (J3 Support, SW17). Trust and safety proposes an action
 * against a vendor (here Saguaro Handyman Co.: Figma doesn't name one) from the case's signals; an admin confirms on AD02
 * (admin console, for admins only). Send to admin needs an action, a reason and an evidence summary (blank to
 * start; Support Demo fills them, as drawn) and puts the proposal on the Escalations queue (SS15) under To admin and
 * Proposals. Review change: Suspend for a set time asks how long.
 */
export default function SuspensionOrRemovalProposal(_: ScreenProps) {
  const state = useSupportState();
  const sent = state.marks['proposal:saguaro'];
  const [action, setAction] = useState<Action | ''>('');
  const [days, setDays] = useState('');
  const [reason, setReason] = useState('');
  const [evidence, setEvidence] = useState('');
  const ready = action && reason.trim() && evidence.trim() && (action !== 'suspend' || days);

  useDemoActions(
    sent
      ? []
      : [
          {
            label: 'Support Demo',
            onClick: () => {
              setAction('remove');
              setReason('Repeat off-platform payment');
              setEvidence('Homeowner messages and payment screenshots');
            },
          },
        ],
  );

  const conversion: [string, string][] = [
    ['Booked jobs', '2 · agent reassigns'],
    ['Held funds', 'Paid for completed work unless disputed'],
    ['Conversion fee', '$18 (booking fee at plan rate)'],
  ];

  return (
    <SupportPage
      active="people"
      breadcrumb={useCrumb('Suspension or removal proposal')}
      title="Propose an action · Vendor"
      subtitle="Trust and safety proposes; an admin confirms on AD02"
    >
      {sent && (
        <Banner tone="success" title="Sent to admin">
          {sent} for Saguaro Handyman Co. is on the Escalations queue for an admin to confirm.{' '}
          <Link to={supportPath('SS15', '?tab=admin&from=proposal')}>Open escalations</Link>
        </Banner>
      )}
      <div className="hc-support__cols">
        <Card className="hc-support__col" gap={3}>
          <h2 className="hc-large-bold">Case · Saguaro Handyman Co.</h2>
          <dl className="hc-support-kv">
            <div>
              <dt>Signals</dt>
              <dd>2 off-platform jobs (Oct, Nov)</dd>
            </div>
            <div>
              <dt>Risk score</dt>
              <dd>82</dd>
            </div>
            <div>
              <dt>Prior warnings</dt>
              <dd>1 written warning, Oct 12</dd>
            </div>
            <div>
              <dt>Linked accounts</dt>
              <dd>None found</dd>
            </div>
          </dl>
        </Card>
        <Card className="hc-support__side" gap={3}>
          <RadioList
            legend="Proposal" required
            name="ss21-action"
            value={sent ? '' : action}
            onChange={setAction}
            disabled={!!sent}
            options={[
              { value: 'warning', label: ACTION_LABEL.warning, hint: 'First offense' },
              { value: 'suspend', label: ACTION_LABEL.suspend },
              { value: 'remove', label: ACTION_LABEL.remove, hint: 'Repeat offense' },
            ]}
          />
          {action === 'suspend' && !sent && (
            <Select
              label="How long" required
              value={days}
              onValueChange={setDays}
              options={['7 days', '14 days', '30 days'].map((d) => ({ value: d, label: d }))}
            />
          )}
          <Input label="Reason" required value={reason} onValueChange={setReason} disabled={!!sent} />
          <Input label="Evidence summary" required value={evidence} onValueChange={setEvidence} disabled={!!sent} />
          <dl className="hc-support-kv">
            {conversion.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <Button
            disabled={!ready || !!sent}
            onClick={() => {
              setMark('proposal-reason:saguaro', reason.trim());
              setMark('proposal:saguaro', action === 'suspend' ? `Suspend for ${days}` : ACTION_LABEL[action as Action]);
            }}
          >
            Send to admin
          </Button>
        </Card>
      </div>
    </SupportPage>
  );
}
