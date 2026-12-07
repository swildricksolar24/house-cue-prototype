import { useNavigate } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { ListRow } from '../../../components/ListRow/ListRow';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { NOT_BUILT } from '../../shells/navPaths';
import type { ScreenProps } from '../registry';
import { ProAppMobilePage, ProAppWebPage, ProCard, ProTable, useProFrom } from './_pro-signup';
import './V18-tax-documents.css';

/** Web table: form, tax year, issued, status */
const FORMS: string[][] = [
  ['1099-K', '2026', 'Jan 31, 2027', 'Not ready'],
  ['1099-K', '2025', 'Feb 20, 2026', 'Corrected'],
  ['1099-K', '2025', 'Jan 31, 2026', 'Replaced'],
];

/** Phone list */
const FORM_ROWS = [
  { title: '2026 Form 1099-K', description: 'Available Jan 31, 2027' },
  { title: '2025 Form 1099-K · corrected', description: 'Feb 20, 2026 · replaces Jan 31 form' },
  { title: '2025 Form 1099-K · original', description: 'Kept in history' },
];

/**
 * V18 Tax documents — Figma J2 mobile 217:9271, web 217:10051 (masters 211:54184 / 211:54185).
 * A page of the pro app under Earnings, opened from V16 Earnings (Tax documents, a review change: Figma draws no
 * way in). Breadcrumb "Earnings / Tax documents"; the phone's back arrow goes to Earnings. Edit on "W-9 on file" opens
 * V06 Payout and tax setup ("Corrections to your W-9 are made in Payout and tax setup."). Download annual CSV has
 * nothing behind it in the prototype: disabled. Forms as drawn.
 */
export default function TaxDocuments(_: ScreenProps) {
  const { device } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const earnings = `${screenPath('V16', 'pro')}${keep}`;

  const w9 = (
    <DetailRow label="W-9 on file" value="Copperwick Pipe Co. · EIN ••-•••4821" actionTo={`${screenPath('V06', 'pro')}${keep}`} />
  );
  const download = (fullWidth: boolean) => (
    <Button fullWidth={fullWidth} disabled title={NOT_BUILT}>
      Download annual CSV
    </Button>
  );

  if (device === 'mobile') {
    return (
      <ProAppMobilePage active="earnings" appTitle="Tax documents" onBack={() => navigate(earnings)}>
        <h1 className="hc-v18-sr">Tax documents</h1>
        {FORM_ROWS.map((r) => (
          <ListRow key={r.title} title={r.title} description={r.description} />
        ))}
        {w9}
        {download(true)}
      </ProAppMobilePage>
    );
  }

  return (
    <ProAppWebPage
      active="earnings"
      title="Tax documents"
      subtitle="1099 forms from the payments platform and the annual export"
      breadcrumb={<ConsoleBreadcrumb parent="Earnings" parentTo={earnings} current="Tax documents" />}
    >
      <div className="hc-v18-web__cols">
        <div className="hc-v18-web__col">
          <ProTable head={['Form', 'Tax year', 'Issued', 'Status']} rows={FORMS} />
          <div className="hc-pro-buttons">{download(false)}</div>
        </div>
        <div className="hc-v18-web__col hc-v18-web__side">
          <ProCard title="Tax details">
            {w9}
            <p className="hc-small hc-muted">Corrections to your W-9 are made in Payout and tax setup.</p>
          </ProCard>
        </div>
      </div>
    </ProAppWebPage>
  );
}
