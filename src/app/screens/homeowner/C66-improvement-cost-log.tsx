import { useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { DataTable, TableAddButton } from '../../../components/DataTable/DataTable';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { SummaryTiles } from '../../../components/SummaryTiles/SummaryTiles';
import { plural } from '../../format';
import { useCurrentHome } from '../../prototype/HomeContext';
import { usePrototype } from '../../prototype/PrototypeContext';
import { onActivateKey } from '../../shells/DialogClose';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { AddDocumentDialog, type DocStart } from './_c24-add-document';
import { DocumentFlyout } from './_document-flyout';
import { asksOf, docDay, findDoc, improvementsOf, useHomeDocs, type Improvement } from './_documents';
import { glanceNav } from './_glance';
import { RecordsCrumb, recordBack, recordNav, recordTab, useDocumentsPlace } from './_home-records';
import { recordTable } from './_record-table';
import { money, TODAY } from './_tasks';
import './C66-improvement-cost-log.css';

/**
 * C66 Improvement cost log — Figma mobile 216:16130 (batch 211:54170), web 216:18227 (batch 211:54171).
 * J1 Home record & maintenance step 11. No Empty/Loading/Error frames are drawn for this screen.
 * Review change (Documents is one list; was its own list, with totals typed in): what you've paid to improve the home,
 * worked out from the receipts and invoices marked as an improvement in Documents. One with no receipt says so and adds it.
 * To Decide are the papers that could count, asked on the document itself. Opened from a property's Documents it stays there.
 */
export default function ImprovementCostLog(_: ScreenProps) {
  const currentHome = useCurrentHome().home;
  const mobile = usePrototype().device === 'mobile';
  const place = useDocumentsPlace();
  const home = useHomeDocs();
  const list = improvementsOf(home.docs, home.fresh);
  const decide = home.docs.filter((d) => asksOf(d, home.quiet).includes('counts'));
  const [adding, setAdding] = useState<DocStart | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [said, setSaid] = useState<string>();
  const [show, setShow] = useState<string | null>(null);
  const [exported, setExported] = useState(false);

  const total = (l: Improvement[]) => l.reduce((n, i) => n + i.amount, 0);
  const year = TODAY.slice(0, 4);
  const thisYear = list.filter((i) => i.date?.startsWith(year));
  const proven = list.filter((i) => i.receipt);
  const start: DocStart = { type: 'Receipt', facts: { counts: 'Improvement' } };
  const proof = (i: Improvement) => (i.receipt ? ['Receipt', i.permit && 'Permit'].filter(Boolean).join(' and ') : 'No Receipt');
  const pick = (i: Improvement) =>
    i.receipt ? (setSaid(undefined), setOpen(i.receipt.id)) : setAdding({ title: `${i.title} receipt`, type: 'Receipt', facts: { amount: i.amount, date: i.date, counts: 'Improvement', improvement: i.id, fills: `doc-missing:${i.id}` } });
  const doc = findDoc(home.docs, open);
  const ids = [...proven.map((i) => i.receipt!.id)];
  const pill = (i: Improvement) => <StatusPill label={proof(i)} tone={i.receipt ? 'success' : 'warning'} />;

  const body = (
    <div className="hc-c66-body">
      {list.length || decide.length ? (
        <>
          <SummaryTiles
            label="Improvements summary"
            tiles={[
              { key: 'total', label: 'All Improvements', value: money(total(list)), meta: plural(list.length, 'improvement'), empty: !list.length },
              { key: 'year', label: 'This Year', value: money(total(thisYear)), meta: thisYear.length ? year : `Nothing in ${year}`, empty: !thisYear.length },
              { key: 'proof', label: 'With Receipts', value: `${proven.length} of ${list.length}`, meta: `${money(total(proven))} you can show`, empty: !proven.length },
              { key: 'decide', label: 'To Decide', value: decide.length, meta: decide[0]?.title ?? 'Nothing right now', empty: !decide.length, action: true },
            ]}
            selected={show}
            onSelect={(key) => (key === 'decide' ? decide[0] && (setSaid(undefined), setOpen(decide[0].id)) : setShow(key === 'total' ? null : key))}
          />
          <DataTable<Improvement>
            {...recordTable}
            id="improvements"
            label="improvements"
            layout={mobile ? 'list' : 'table'}
            rows={show === 'year' ? thisYear : show === 'proof' ? proven : list}
            rowKey={(i) => i.id}
            onRowClick={pick}
            actions={<TableAddButton label="Add Improvement" onClick={() => setAdding(start)} compact={mobile} />}
            columns={[
              { key: 'improvement', label: 'Improvement', className: 'hc-c11-col--task', rowHeader: true, value: (i) => i.title, render: (i) => i.title },
              { key: 'date', label: 'Date', value: (i) => i.date ?? '', render: (i) => (i.date ? docDay(i.date) : '—') },
              { key: 'cost', label: 'Cost', value: (i) => i.amount, render: (i) => money(i.amount) },
              { key: 'proof', label: 'Proof', filter: true, value: proof, render: pill },
            ]}
            renderList={(found) => (
              <div className="hc-c40-tenant-list">
                {found.map((i) => (
                  <div key={i.id} className="hc-c40-tenant-row hc-c40-tenant-row--link" role="button" tabIndex={0} onClick={() => pick(i)} onKeyDown={onActivateKey(() => pick(i))}>
                    <div className="hc-c40-tenant-row__text">
                      <p className="hc-medium-semibold">{i.title}</p>
                      <p className="hc-small hc-muted">{[money(i.amount), i.date && docDay(i.date)].filter(Boolean).join(' · ')}</p>
                    </div>
                    {pill(i)}
                  </div>
                ))}
              </div>
            )}
          />
          <div className="hc-c66-actions">
            <Button variant="secondary" leadingIcon="download" onClick={() => setExported(true)}>
              Export for Taxes
            </Button>
            {exported && (
              <p className="hc-small hc-muted" role="status">
                In the app this saves the list and its receipts as one PDF. Check with a tax adviser on what counts.
              </p>
            )}
          </div>
        </>
      ) : (
        <StateBlock title="No improvements yet" body="Mark a receipt as an improvement and it’s added up here. It can lower the tax when you sell." actionLabel="Add Improvement" onAction={() => setAdding(start)} />
      )}
      {doc && <DocumentFlyout doc={doc} home={home} nav={glanceNav('document', doc.id, ids.includes(doc.id) ? ids : [doc.id], setOpen)} all={place === 'all-documents'} said={said} onOpen={setOpen} onClose={() => setOpen(null)} />}
      {adding && (
        <AddDocumentDialog
          heading={adding.title ? 'Add Receipt' : 'Add Improvement'}
          start={adding}
          onCancel={() => setAdding(null)}
          onAdd={(id, title) => {
            setAdding(null);
            setSaid(`${title} is in your documents.`);
            setOpen(id);
          }}
        />
      )}
    </div>
  );

  if (mobile)
    return (
      <MobileShell header={{ title: 'Improvements', backTo: recordBack(place) }} tab={recordTab(place)} background="page">
        {body}
      </MobileShell>
    );
  return (
    <WebShell nav={recordNav(place)}>
      <div className="hc-web">
        <RecordsCrumb place={place} current="Improvements" />
        <header className="hc-c66-web__head">
          <h1 className="hc-h2">Improvements</h1>
          <p className="hc-medium hc-muted">What you’ve paid to improve {currentHome.address}, for tax time when you sell</p>
        </header>
        {body}
      </div>
    </WebShell>
  );
}
