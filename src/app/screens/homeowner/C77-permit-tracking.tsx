import { useState } from 'react';
import { TableAddButton } from '../../../components/DataTable/DataTable';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { AddDocumentDialog } from './_c24-add-document';
import { permitsOf, useHomeDocs } from './_documents';
import { DocumentsList } from './_documents-table';
import { RecordsCrumb, recordBack, recordNav, recordTab, useDocumentsPlace } from './_home-records';
import './C77-permit-tracking.css';

/**
 * C77 Permit tracking — Figma batch W2 (68:1659). J1 Job in progress step 4 (mobile 217:31259, web 217:31994). No state
 * frames. Review change (Documents is one list; was its own table and a timeline of one permit): the home's permits, read
 * from Documents; a row opens the document's quick look, which shows how far along the permit is. Add Permit adds a
 * document. Opened from a property's Documents it stays in that property.
 */
export default function PermitTracking(_: ScreenProps) {
  const mobile = usePrototype().device === 'mobile';
  const place = useDocumentsPlace();
  const home = useHomeDocs();
  const permits = permitsOf(home.docs);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [said, setSaid] = useState<string>();
  const body = (
    <>
      {permits.length ? (
        <DocumentsList id="permits" home={home} rows={permits} actions={<TableAddButton label="Add Permit" onClick={() => setAdding(true)} compact={mobile} />} open={open} onOpen={(id) => (setSaid(undefined), setOpen(id))} said={said} all={place === 'all-documents'} />
      ) : (
        <StateBlock title="No permits yet" body="Permits for work on the home go here, from application to final inspection. A buyer will ask for them." actionLabel="Add Permit" onAction={() => setAdding(true)} />
      )}
      {adding && (
        <AddDocumentDialog
          heading="Add Permit"
          start={{ type: 'Permit' }}
          onCancel={() => setAdding(false)}
          onAdd={(id, title) => {
            setAdding(false);
            setSaid(`${title} is in your permits and documents.`);
            setOpen(id);
          }}
        />
      )}
    </>
  );
  if (mobile)
    return (
      <MobileShell header={{ title: 'Permits', backTo: recordBack(place) }} tab={recordTab(place)} background="page">
        {body}
      </MobileShell>
    );
  return (
    <WebShell nav={recordNav(place)}>
      <div className="hc-web">
        <RecordsCrumb place={place} current="Permits" />
        <header className="hc-c77-web__head">
          <h1 className="hc-h2">Permits</h1>
          <p className="hc-medium hc-muted">Permits for work on the home, from application to final inspection</p>
        </header>
        {body}
      </div>
    </WebShell>
  );
}
