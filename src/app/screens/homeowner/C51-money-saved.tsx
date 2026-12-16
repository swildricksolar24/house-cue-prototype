import { Button } from '../../../components/Button/Button';
import { RecordsCrumb, recordBack, recordNav, recordTab } from './_home-records';
import { MetricRow } from '../../../components/MetricRow/MetricRow';
import { useCurrentHome } from '../../prototype/HomeContext';
import { useHomeNickname } from '../../prototype/homeNickname';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import './C51-money-saved.css';

const SAVINGS = [{ date: 'Aug 30', source: 'Warranty claim · dishwasher pump', amount: '$86' }];

/** C51 Money saved — Figma mobile 218:19730, web 218:21096 (J1 Membership & credits step 5) */
export default function MoneySaved(_: ScreenProps) {
  // Review change: the home you're in (a new homeowner's own address), not the demo's 2218 W Palm Ln
  const currentHome = useCurrentHome().home;
  // Review change: the home's nickname (My Home, Property tab) shows in place of the address under the title when set
  const homeName = useHomeNickname() || currentHome.address;
  const { device } = usePrototype();

  if (device === 'mobile') {
    return (
      <MobileShell header={{ title: 'Money saved', backTo: recordBack('dashboard') }} tab={recordTab('dashboard')}>
        <div className="hc-c51-stack">
          <div className="hc-c51-row">
            <Card as="div" gap={1}>
              <p className="hc-small hc-muted">Saved this year</p>
              <p className="hc-large-bold">$86</p>
            </Card>
            <Card as="div" gap={1}>
              <p className="hc-small hc-muted">Guarantee</p>
              <p className="hc-large-bold">$49 a year</p>
            </Card>
          </div>
          <div className="hc-c51-details">
            <MetricRow label="Warranty claims paid" value="$86" />
            <MetricRow label="Fair-price savings · from Wave 2" value="Not counted at launch" />
            <MetricRow label="Rebates and deals" value="Not counted at launch" />
          </div>
          <p className="hc-small hc-muted">On an annual membership, if you save less than $49 this year, claim the difference at renewal.</p>
        </div>
      </MobileShell>
    );
  }

  return (
    <WebShell nav={recordNav('dashboard')}>
      <div className="hc-web">
        {/* Review change: Records is split up; this page now sits under the Dashboard (_home-records.tsx) */}
        <RecordsCrumb place="dashboard" current="Money Saved" />
        <header className="hc-c51-web__head">
          <h1 className="hc-h2">Money saved</h1>
          <p className="hc-medium hc-muted">{homeName} · membership year ends Mar 15, 2027</p>
        </header>
        <div className="hc-web__cols">
          <div className="hc-web__col">
            <div className="hc-c51-row">
              <Card as="div" gap={1}>
                <p className="hc-small hc-muted">Saved this year</p>
                <p className="hc-h3">$86</p>
                <p className="hc-small hc-muted">Warranty claims</p>
              </Card>
              <Card as="div" gap={1}>
                <p className="hc-small hc-muted">Guarantee</p>
                <p className="hc-h3">$49</p>
                <p className="hc-small hc-muted">Annual members</p>
              </Card>
            </div>
            <table className="hc-c51-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Source</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {SAVINGS.map((s) => (
                  <tr key={s.date + s.source}>
                    <td>{s.date}</td>
                    <td>{s.source}</td>
                    <td>{s.amount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Card className="hc-c51-card--gap hc-c51-web__side" gap={1}>
            <h2 className="hc-large-bold">Savings guarantee</h2>
            <p className="hc-medium">At renewal, if you saved less than $49, you can claim the difference.</p>
            <Button variant="secondary">
              Claim refund
            </Button>
            <p className="hc-small hc-muted">Shows at the end of the annual term. Disagree with a saving? Contact support.</p>
          </Card>
        </div>
      </div>
    </WebShell>
  );
}
