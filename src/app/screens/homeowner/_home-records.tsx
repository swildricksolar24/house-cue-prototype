import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { usePropertyAddress } from '../../prototype/homeNickname';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { useFlow } from '../../prototype/flow';
import { onActivateKey } from '../../shells/DialogClose';
import { homeTab, propertiesPath } from './_home-links';
import './C40-my-jobs.css';

/**
 * Review change: the home's other records (Shutoff map, Replacement budget, Improvement cost log, Home Health
 * certificate, Permits, Money saved) live on My Home's Records tab, not as links on the Dashboard. Each page sits under
 * My Home: the menu shows Home and the breadcrumb is My Home / Records / <page>.
 */
export const HOME_RECORDS: { code: string; title: string; icon: IconName }[] = [
  { code: 'C65', title: 'Shutoff Map', icon: 'location' },
  { code: 'C71', title: 'Replacement Budget', icon: 'dollar-sign' },
  { code: 'C66', title: 'Improvement Cost Log', icon: 'orders' },
  { code: 'C72', title: 'Home Health Certificate', icon: 'shield' },
  { code: 'C77', title: 'Permits', icon: 'document' },
  { code: 'C51', title: 'Money Saved', icon: 'data' },
];

/** My Home's Records tab: one row per record page */
export function RecordsTab() {
  const flow = useFlow();
  return (
    <div className="hc-c40-tenant-list">
      {HOME_RECORDS.map((r) => (
        <div key={r.code} className="hc-c40-tenant-row hc-c40-tenant-row--link" role="link" tabIndex={0} onClick={() => flow.go(r.code)} onKeyDown={onActivateKey(() => flow.go(r.code))}>
          <span className="hc-c40-job-icon" aria-hidden>
            <Icon name={r.icon} size={24} />
          </span>
          <div className="hc-c40-tenant-row__text">
            <p className="hc-medium-semibold">{r.title}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

/** A record page's breadcrumb: Properties / <property> / Records / <page> */
export function RecordsCrumb({ current }: { current: string }) {
  const propName = usePropertyAddress();
  return <ConsoleBreadcrumb parent="Properties" parentTo={propertiesPath()} trail={[{ label: propName, to: homeTab('property') }, { label: 'Records', to: homeTab('records') }]} current={current} />;
}

/** Where a record page's phone back goes when there's no page before it */
export const RECORDS_BACK = homeTab('records');
