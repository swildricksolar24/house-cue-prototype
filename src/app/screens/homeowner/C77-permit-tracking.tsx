import { Banner } from '../../../components/Banner/Banner';
import { RecordsCrumb, recordBack, recordNav, recordTab } from './_home-records';
import { Button } from '../../../components/Button/Button';
import { ListRow } from '../../../components/ListRow/ListRow';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { TimelineStep, type TimelineStepState } from '../../../components/TimelineStep/TimelineStep';
import { useFlow } from '../../prototype/flow';
import { useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import { DataTable } from '../../../components/DataTable/DataTable';
import './C77-permit-tracking.css';

/* C77 Permit tracking — Figma batch W2 (68:1659). J1 Job in progress step 4 (mobile 217:31259, web 217:31994). No state frames. */

const PERMIT_TITLE = 'AC replacement · P-24-1182';

type Step = { state: TimelineStepState; title: string; mobileMeta?: string; webMeta?: string };

const STEPS: Step[] = [
  { state: 'done', title: 'Applied', mobileMeta: 'Jun 3 · Desert Air pulled it', webMeta: 'Jun 3' },
  { state: 'done', title: 'Issued', mobileMeta: 'Jun 6', webMeta: 'Jun 6' },
  { state: 'current', title: 'Final inspection', mobileMeta: 'Jun 20 · 8 am–12 pm', webMeta: 'Jun 20 · 8 am–12 pm' },
  { state: 'upcoming', title: 'Closed' },
];

type Permit = { project: string; permit: string; pulledBy: string; status: string };

const PERMITS: Permit[] = [
  { project: 'AC replacement', permit: 'P-24-1182', pulledBy: 'Desert Air', status: 'Inspection Jun 20' },
  { project: 'Patio cover', permit: 'P-23-0711', pulledBy: 'You', status: 'Closed' },
  { project: 'Water heater swap', permit: '—', pulledBy: 'Not needed', status: '—' },
];

export default function PermitTracking(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const mobile = device === 'mobile';
  // Review change: the new homeowner (prototype/newUser.ts) has no permits, so the page shows an empty state ("No
  // permits yet") above Add a permit, which still moves on. They used to see the demo's permits: AC replacement
  // P-24-1182 by Desert Air (inspection Jun 20, with its timeline), Patio cover P-23-0711 by You (Closed) and the
  // water heater swap (permit not needed).
  const fresh = useNewUser() === 'homeowner';
  const empty = <StateBlock title="No permits yet" body="Permits for your home projects show up here, from application to final inspection." />;

  const timeline = (
    <ol className="hc-c77-timeline">
      {STEPS.map((s) => (
        <TimelineStep key={s.title} state={s.state} title={s.title} meta={mobile ? s.mobileMeta : s.webMeta} />
      ))}
    </ol>
  );

  if (mobile) {
    return (
      <MobileShell header={{ title: 'Permits', backTo: recordBack('documents') }} tab={recordTab('documents')} background="page">
        {fresh ? (
          empty
        ) : (
          <>
            <Card>
              <h2 className="hc-large-bold">{PERMIT_TITLE}</h2>
              <StatusPill className="hc-c77-pill" label="Inspection booked" tone="warning" />
              {timeline}
            </Card>
            <ListRow title="Water heater swap" description="Permit not needed · City of Tucson" />
          </>
        )}
        <Button fullWidth onClick={flow.goNext}>
          Add a permit
        </Button>
      </MobileShell>
    );
  }

  return (
    <WebShell nav={recordNav('documents')}>
      <div className="hc-web">
        {/* Review change: Records is split up; this page now sits under Documents (_home-records.tsx) */}
        <RecordsCrumb place="documents" current="Permits" />
        <header className="hc-c77-web__head">
          <h1 className="hc-h2">Permits</h1>
          <p className="hc-medium hc-muted">Permits for home projects, from application to final inspection</p>
        </header>
        <div className="hc-web__cols">
          <div className="hc-c77-web__main">
            {fresh ? (
              empty
            ) : (
              // Review change: the permits table uses the shared DataTable: search, sort by a column, filter by Pulled
              // by and Status, drag columns into another order
              <DataTable<Permit>
                id="permits"
                label="permits"
                rows={PERMITS}
                rowKey={(p) => p.project}
                tableClassName="hc-c77-table"
                columns={[
                  { key: 'project', label: 'Project', rowHeader: true, value: (p) => p.project, render: (p) => p.project },
                  { key: 'permit', label: 'Permit', className: 'hc-c77-table__permit', value: (p) => p.permit, render: (p) => p.permit },
                  { key: 'by', label: 'Pulled by', className: 'hc-c77-table__by', filter: true, value: (p) => p.pulledBy, render: (p) => p.pulledBy },
                  { key: 'status', label: 'Status', className: 'hc-c77-table__status', filter: true, value: (p) => p.status, render: (p) => p.status },
                ]}
              />
            )}
            <div>
              <Button onClick={flow.goNext}>Add a permit</Button>
            </div>
          </div>
          <aside className="hc-c77-web__side">
            {!fresh && (
              <Card>
                <h2 className="hc-large-bold">{PERMIT_TITLE}</h2>
                {timeline}
              </Card>
            )}
            <Banner tone="info">Closed permits are saved to your vault and the improvement cost log.</Banner>
          </aside>
        </div>
      </div>
    </WebShell>
  );
}
