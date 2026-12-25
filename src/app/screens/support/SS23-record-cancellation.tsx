import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Select } from '../../../components/Select/Select';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { TimelineStep } from '../../../components/TimelineStep/TimelineStep';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { RadioList, SupportPage, supportPath, useCrumb } from './_console';
import { JOBS, setMark, useSupportState } from './_support-data';

type Who = 'homeowner' | 'vendor';
const REASONS: Record<Who, string[]> = {
  homeowner: ['No longer needed', 'Found another pro', 'Can’t be home then'],
  vendor: ['Can’t make the time', 'Job outside their trade', 'Sick or emergency'],
};
const NOTICE = ['Called support Nov 20, 4:10 PM (21 h before)', 'Called support Nov 19, 9:00 AM (52 h before)'];

/**
 * SS23 Record cancellation — Figma web 214:2604 (J3 Support, SW15). For a user who can't use the app: the job's
 * timeline, then who is cancelling, why and when they told us; the fee and the hold follow the vendor's terms (inside
 * 24 hours the homeowner pays the $40 late-cancel fee, all of it to the vendor; a vendor cancelling costs the homeowner
 * nothing). Confirm cancellation runs exactly as an in-app cancellation and the job's timeline shows it.
 * Opened from a job that hasn't started (Job timeline's Record cancellation, J-20977 as drawn). The form starts blank
 * (Figma shows it filled in); Support Demo on the helper menu fills it.
 */
export default function RecordCancellation(_: ScreenProps) {
  const [params] = useSearchParams();
  const job = JOBS.find((j) => j.id === params.get('job')) ?? JOBS.find((j) => j.scheduled)!;
  const state = useSupportState();
  const done = state.marks[`cancel:${job.id}`];
  const [who, setWho] = useState<Who | ''>('');
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState('');
  const late = notice === NOTICE[0];
  const fee = who === 'homeowner' && late ? 40 : 0;
  const ready = who && reason && notice;

  useDemoActions(
    job.scheduled && !done
      ? [
          {
            label: 'Support Demo',
            onClick: () => {
              setWho('homeowner');
              setReason(REASONS.homeowner[0]);
              setNotice(NOTICE[0]);
            },
          },
        ]
      : [],
  );

  const timeline = `?job=${job.id}&from=cancellation`;

  return (
    <SupportPage
      active="jobs"
      breadcrumb={useCrumb('Record cancellation')}
      title={`Job ${job.id} · ${job.title}`}
      subtitle="Record a cancellation for a user who can’t use the app"
    >
      {!job.scheduled ? (
        <Card>
          <StateBlock
            kind="empty"
            icon="information"
            title="This job has started"
            body="Only a job that hasn’t started can be cancelled. For work in progress, open a dispute or a refund."
          />
        </Card>
      ) : (
        <div className="hc-support__cols">
          <Card className="hc-support__col" gap={4}>
            <h2 className="hc-large-bold">Timeline</h2>
            <ol className="hc-ss08-events">
              <TimelineStep state="done" title="Booked" meta={job.scheduled.booked} />
              <TimelineStep state="done" title="Confirmed by vendor" meta={job.scheduled.confirmed} />
              <TimelineStep state={done ? 'done' : 'current'} title="Scheduled" meta={job.scheduled.when} />
              {done && <TimelineStep state="current" title={`Cancelled by support for the ${done.split('|')[0]}`} meta="Just now · support" />}
            </ol>
          </Card>
          <Card className="hc-support__side" gap={3}>
            {done ? (
              <>
                <Banner tone="success" title="Cancellation recorded">
                  The job is cancelled as if it was done in the app.{' '}
                  {done.split('|')[1] === '0' ? 'The hold is voided in full.' : `The hold is voided except the $${done.split('|')[1]} fee, which goes to the vendor.`}
                </Banner>
                <Button to={supportPath('SS08', timeline)}>Open the job timeline</Button>
              </>
            ) : (
              <>
                <RadioList
                  legend="Record cancellation" required
                  name="ss23-who"
                  value={who}
                  onChange={(v) => {
                    setWho(v);
                    setReason('');
                  }}
                  options={[
                    { value: 'homeowner', label: 'Homeowner is cancelling' },
                    { value: 'vendor', label: 'Vendor is cancelling' },
                  ]}
                />
                <Select
                  label="Reason" required
                  value={reason}
                  onValueChange={setReason}
                  disabled={!who}
                  options={(who ? REASONS[who] : []).map((r) => ({ value: r, label: r }))}
                />
                <Select label="Notice given" required value={notice} onValueChange={setNotice} options={NOTICE.map((n) => ({ value: n, label: n }))} />
                <dl className="hc-support-kv">
                  <div>
                    <dt>Fee under vendor terms</dt>
                    <dd>{ready ? (fee ? `$${fee} late-cancel fee` : 'No fee') : '—'}</dd>
                  </div>
                  <div>
                    <dt>Hold</dt>
                    <dd>{ready ? (fee ? `Voided except $${fee}` : 'Voided in full') : '—'}</dd>
                  </div>
                  <div>
                    <dt>Fee goes to</dt>
                    <dd>{ready ? (fee ? 'Vendor, in full' : '—') : '—'}</dd>
                  </div>
                </dl>
                <Button disabled={!ready} onClick={() => setMark(`cancel:${job.id}`, `${who}|${fee}`)}>
                  Confirm cancellation
                </Button>
                <p className="hc-small hc-muted">
                  Runs exactly as an in-app cancellation; the timeline shows “cancelled by support for the homeowner”.
                </p>
              </>
            )}
          </Card>
        </div>
      )}
    </SupportPage>
  );
}
