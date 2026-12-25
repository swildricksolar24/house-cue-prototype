import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { ListRow } from '../../../components/ListRow/ListRow';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { AdminPage, RadioList, RowLink, adminPath, useAdminCrumb } from './_admin';
import {
  RECHECK_AFTER,
  REJECT_REASONS,
  decideRenewal,
  decideVendor,
  docsAfter,
  useVendorState,
  vendorOrFirst,
  type RejectReason,
  type Vendor,
} from './_vendor-data';
import './AD05-vendor-compliance-detail.css';

/**
 * AD05 Vendor compliance detail — Figma web 215:1470, and the branch "Vendor approved" (233:12733, the same page opened
 * from the queue after Approve) (J4 Admin, AW3, AW4). Every license, insurance policy and check of one pro (?vendor=;
 * without it, the first pro in the queue), the lapse rules, an uploaded renewal to verify, and the history.
 * Review changes (redesign for the ~726px content column):
 * - A pro waiting in the queue gets AD04's decision card at the top (Figma draws it beside the queue: the details,
 *   license photo vs registry record, Approve / Request documents / Reject and the appeal note). Approve makes the pro
 *   live and shows this page in its "Vendor approved" state: a success banner, the decision card gone, the queue
 *   showing them under Approved. Reject asks for a reason first (radio choices, blank until picked; Admin Demo on the
 *   helper menu picks Unqualified), then opens the background check tracker in its "Vendor rejected" state, with the
 *   queue as the breadcrumb as Figma draws it. Request documents keeps the pro in the queue under Documents requested.
 * - The documents table merges Number under the document's name (Figma: its own column) to fit.
 * - Renewal uploaded and History stay side by side (two small cards). Verify (and the header's Verify renewal, which
 *   does the same) marks the policy Verified with the new expiry and adds a History line; Reject adds a History line.
 *   A pro with no renewal waiting has no Verify renewal button.
 * - The Background check row opens the background check tracker (AD06, ?vendor=…&from=compliance; its muted line says
 *   "open the tracker"). Figma's frame opens AD06 on any click; the header keeps only Verify renewal, as drawn.
 */
export default function VendorComplianceDetail(_: ScreenProps) {
  const [params] = useSearchParams();
  const v = vendorOrFirst(params.get('vendor'));
  return <Compliance key={v.id} v={v} />;
}

function Compliance({ v }: { v: Vendor }) {
  const state = useVendorState();
  const navigate = useNavigate();
  const crumb = useAdminCrumb('Vendor compliance detail');
  const decision = state.decisions[v.id];
  const renewal = state.renewals[v.id];
  const deciding = v.queued && (!decision || decision.kind === 'documents');
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState<RejectReason | ''>('');
  const docs = docsAfter(v, renewal);
  const renewalOpen = !!v.renewal && !renewal;

  useDemoActions(deciding && rejecting ? [{ label: 'Admin Demo', onClick: () => setReason('unqualified') }] : []);

  const history = [
    ...(decision?.kind === 'approved' ? [{ title: 'Nov 18 · approved by you', meta: `Live as ${v.tier}` }] : []),
    ...(decision?.kind === 'rejected' ? [{ title: 'Nov 18 · rejected by you', meta: REJECT_REASONS[decision.reason].label }] : []),
    ...(decision?.kind === 'documents' ? [{ title: 'Nov 18 · documents requested', meta: 'Vendor asked to upload them' }] : []),
    ...(renewal && v.renewal
      ? [{ title: `Nov 18 · renewal ${renewal}`, meta: renewal === 'verified' ? `${v.renewal.doc} now expires ${v.renewal.newExpiry}` : 'Vendor asked for a valid renewal' }]
      : []),
    ...v.history,
  ];

  const reject = () => {
    if (!reason) return;
    decideVendor(v.id, { kind: 'rejected', reason });
    navigate(adminPath('AD06', `?vendor=${v.id}&from=verification`));
  };

  return (
    <AdminPage
      active="vendors"
      breadcrumb={crumb}
      title={`Compliance · ${v.name}`}
      subtitle="Every license, insurance policy and check, with expiry, source and status"
      actions={renewalOpen && <Button onClick={() => decideRenewal(v.id, 'verified')}>Verify renewal</Button>}
    >
      {decision?.kind === 'approved' && (
        <Banner tone="success" title={`${v.name} approved`}>
          Live at their tier: {v.score ?? '—'} · {v.tier}.
          {v.check.status === 'Pending' ? ' Quote-only until the background check passes.' : ' They can quote and book jobs now.'}
        </Banner>
      )}
      {decision?.kind === 'rejected' && (
        <Banner tone="error" title={`${v.name} rejected: ${REJECT_REASONS[decision.reason].label}`}>
          Not live; they see the reason with the free appeal route, and a recheck is allowed after {RECHECK_AFTER}.
        </Banner>
      )}

      {deciding && (
        <Card gap={4}>
          <div className="hc-ad05-decide__head">
            <h2 className="hc-large-bold">Approve, reject or request documents</h2>
            <span className="hc-small hc-muted">Waiting {v.waiting}</span>
          </div>
          {decision?.kind === 'documents' && (
            <Banner tone="info" title="Documents requested">
              The vendor was asked to upload the missing or expiring documents; they stay in the queue until they do.
            </Banner>
          )}
          <dl className="hc-support-kv">
            {(
              [
                ['License', v.licenseLine],
                ['Insurance', v.insuranceLine],
                ['Background', v.backgroundLine],
                ['Trades', v.trades],
                ['Area', v.area],
                ['Score · tier', `${v.score ?? '—'} · ${v.tier}`],
              ] as const
            ).map(([k, val]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{val}</dd>
              </div>
            ))}
          </dl>
          <ImagePlaceholder label="License photo vs registry record" height={100} />
          {rejecting ? (
            <div className="hc-ad05-reject">
              <RadioList
                legend="Why are you rejecting them?" required
                name="ad05-reason"
                value={reason}
                onChange={setReason}
                options={(Object.keys(REJECT_REASONS) as RejectReason[]).map((r) => ({
                  value: r,
                  label: REJECT_REASONS[r].label,
                  hint: REJECT_REASONS[r].hint,
                }))}
              />
              <div className="hc-support-actions">
                <Button variant="destructive" disabled={!reason} onClick={reject}>
                  Reject
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setRejecting(false);
                    setReason('');
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="hc-support-actions">
              <Button onClick={() => decideVendor(v.id, { kind: 'approved' })}>Approve</Button>
              <Button variant="secondary" disabled={decision?.kind === 'documents'} onClick={() => decideVendor(v.id, { kind: 'documents' })}>
                Request documents
              </Button>
              <Button variant="secondary" onClick={() => setRejecting(true)}>
                Reject
              </Button>
            </div>
          )}
          <p className="hc-small hc-muted">Reject needs a reason; the vendor sees it with the free appeal route.</p>
        </Card>
      )}

      <div className="hc-support-table-wrap">
        <table className="hc-support-table hc-admin-table">
          <thead>
            <tr>
              <th scope="col">Document</th>
              <th scope="col">Expires</th>
              <th scope="col">Source</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {docs.map((d) => {
              const cell = (
                <span className="hc-admin-cell">
                  <span>{d.doc}</span>
                  <span className="hc-small hc-muted">{d.doc === 'Background check' ? `${d.number} · open the tracker` : d.number}</span>
                </span>
              );
              return (
                <tr key={d.doc}>
                  <th scope="row">
                    {d.doc === 'Background check' ? <RowLink to={adminPath('AD06', `?vendor=${v.id}&from=compliance`)}>{cell}</RowLink> : cell}
                  </th>
                  <td>{d.expires}</td>
                  <td>{d.source}</td>
                  <td>
                    <StatusPill label={d.status.label} tone={d.status.tone} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Banner tone="warning" title="Lapse rules (automatic)">
        During any lapse, new requests are blocked. Booked jobs continue if insurance is valid; an insurance lapse pauses
        booked jobs. A failed license or insurance re-check suspends the vendor automatically.
      </Banner>

      <div className={v.renewal ? 'hc-support__grid2 hc-ad05-cards' : 'hc-ad05-cards'}>
        {v.renewal && (
          <Card gap={2}>
            <h2 className="hc-large-bold">Renewal uploaded</h2>
            <dl className="hc-support-kv">
              <div>
                <dt>Document</dt>
                <dd>{v.renewal.document}</dd>
              </div>
              <div>
                <dt>New expiry</dt>
                <dd>{v.renewal.newExpiry}</dd>
              </div>
            </dl>
            {renewal ? (
              <StatusPill
                className="hc-ad05-renewal-status"
                label={renewal === 'verified' ? 'Verified' : 'Rejected'}
                tone={renewal === 'verified' ? 'success' : 'danger'}
              />
            ) : (
              <div className="hc-support-actions hc-ad05-renewal-actions">
                <Button onClick={() => decideRenewal(v.id, 'verified')}>Verify</Button>
                <Button variant="secondary" onClick={() => decideRenewal(v.id, 'rejected')}>
                  Reject
                </Button>
              </div>
            )}
          </Card>
        )}
        <Card gap={0}>
          <h2 className="hc-large-bold">History</h2>
          {history.map((h) => (
            <ListRow key={h.title} title={h.title} description={h.meta} />
          ))}
        </Card>
      </div>
    </AdminPage>
  );
}
