import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { StatTile } from '../../../components/StatTile/StatTile';
import type { ScreenProps } from '../registry';
import { SupportPage, supportPath, useCrumb } from './_console';

const AGENTS: [string, number, string, string][] = [
  ['K. Ruiz', 142, '97%', '96%'],
  ['M. Alvarez', 131, '93%', '94%'],
  ['J. Chen', 118, '89%', '91%'],
  ['You', 126, '95%', '94%'],
];

/**
 * SS16 Support metrics — Figma web 214:4500 (J3 Support, SW18). Your SLA and satisfaction this week, and the team view
 * for seniors: first response, resolution and satisfaction, this week's totals, each agent, and what caused the SLA
 * breaches. Read-only. Opened from My queue (review change: a Metrics button) and the Help article editor.
 */
export default function SupportMetrics(_: ScreenProps) {
  const you = AGENTS.find((a) => a[0] === 'You')!;
  return (
    <SupportPage
      breadcrumb={useCrumb('Support metrics')}
      title="Support metrics"
      subtitle="Your SLA and satisfaction this week · team view for seniors"
      actions={
        <Button variant="secondary" to={supportPath('SS14', '?from=metrics')}>
          Help articles
        </Button>
      }
    >
      <div className="hc-support__cols">
        <div className="hc-support__col">
          <div className="hc-support__grid3">
            <StatTile label="First response" value="3m 40s" meta="Target 5m" />
            <StatTile label="Resolution" value="4h 12m" meta="Target 8h" />
            <StatTile label="Satisfaction" value="94%" meta="128 ratings" />
          </div>
          <div className="hc-support-table-wrap">
            <table className="hc-support-table">
              <thead>
                <tr>
                  <th scope="col">Agent</th>
                  <th scope="col">Tickets</th>
                  <th scope="col">SLA met</th>
                  <th scope="col">CSAT</th>
                </tr>
              </thead>
              <tbody>
                {AGENTS.map(([name, tickets, sla, csat]) => (
                  <tr key={name} className={name === 'You' ? 'is-current' : undefined}>
                    <th scope="row">{name}</th>
                    <td>{tickets}</td>
                    <td>{sla}</td>
                    <td>{csat}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div className="hc-support__side">
          <Card gap={3}>
            <h2 className="hc-large-bold">This week</h2>
            <dl className="hc-support-kv">
              <div>
                <dt>Tickets closed</dt>
                <dd>{you[1]}</dd>
              </div>
              <div>
                <dt>SLA breaches</dt>
                <dd>6</dd>
              </div>
              <div>
                <dt>Spanish tickets</dt>
                <dd>31%</dd>
              </div>
            </dl>
          </Card>
          <Card gap={2}>
            <h2 className="hc-large-bold">6 SLA breaches</h2>
            <p className="hc-medium">Most were refund requests waiting on finance.</p>
          </Card>
        </div>
      </div>
    </SupportPage>
  );
}
