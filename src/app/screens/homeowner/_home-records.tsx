import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import type { HomeownerNavKey } from '../../../components/TabBar/TabBar';
import { usePropertyAddress } from '../../prototype/homeNickname';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { useFlow } from '../../prototype/flow';
import { onActivateKey } from '../../shells/DialogClose';
import { homeownerPaths } from '../../shells/navPaths';
import { homeTab, propertyCrumb } from './_home-links';
import './C40-my-jobs.css';

/**
 * Review change: Records is split up. It was a list of six pages (its own menu item and a property tab) that was hard to
 * explain; each page now sits where people look for it:
 * - Shutoff Map (Details' Outside and Utilities, and Emergency) and Health Report (was Home Health Certificate; pinned
 *   on Documents): the property's page
 * - Coming Replacements (C71, was Replacement Budget): Budget (was Plan), with the Savings center (C27)
 * - Permits (C77) and Improvements (C66, was Improvement Cost Log): Documents
 * - Money Saved (C51): a card on the Dashboard
 * Each page's breadcrumb, menu item, phone tab and back follow its new place.
 */
export type RecordPlace = 'property' | 'plan' | 'budget' | 'documents' | 'dashboard';

const PLACE_NAV: Record<RecordPlace, HomeownerNavKey> = { property: 'house', plan: 'plan', budget: 'budget', documents: 'documents', dashboard: 'home' };
/** The phone's tab: Documents isn't on the phone's tab bar, so its pages sit under Property there */
const PLACE_TAB: Record<RecordPlace, 'house' | 'plan' | 'home'> = { property: 'house', plan: 'plan', budget: 'house', documents: 'house', dashboard: 'home' };
const PLACE_LABEL: Record<Exclude<RecordPlace, 'property'>, string> = { plan: 'Tasks', budget: 'Budget', documents: 'Documents', dashboard: 'Dashboard' };

/** The menu item a record page highlights */
export const recordNav = (place: RecordPlace) => PLACE_NAV[place];
/** The phone tab a record page shows as current */
export const recordTab = (place: RecordPlace) => PLACE_TAB[place];
/** Where a record page's back goes when there's no page before it */
// Review change: a Budget page goes back to its property's Budget tab
export const recordBack = (place: RecordPlace) => (place === 'property' || place === 'budget' ? homeTab(place) : homeownerPaths[PLACE_NAV[place]]);

/** A record page's breadcrumb: Properties / <property> / <page>, else Plan, Documents or Dashboard / <page> */
export function RecordsCrumb({ place, current }: { place: RecordPlace; current: string }) {
  const propName = usePropertyAddress();
  if (place === 'property') return <ConsoleBreadcrumb {...propertyCrumb(propName)} current={current} />;
  return <ConsoleBreadcrumb parent={PLACE_LABEL[place]} parentTo={recordBack(place)} current={current} />;
}

export type RecordLink = { code: string; title: string; note: string; icon: IconName };

/** Permits and Improvements, under Documents */
export const DOCUMENT_RECORDS: RecordLink[] = [
  { code: 'C77', title: 'Permits', note: 'Permits on file for work done on the house', icon: 'document' },
  { code: 'C66', title: 'Improvements', note: 'Upgrades you’ve paid for, kept for tax time when you sell', icon: 'orders' },
];

/** Rows that open record pages: an icon, the title and a plain line on what it is */
export function RecordLinks({ links }: { links: RecordLink[] }) {
  const flow = useFlow();
  return (
    <div className="hc-c40-tenant-list">
      {links.map((r) => (
        <div key={r.code} className="hc-c40-tenant-row hc-c40-tenant-row--link" role="link" tabIndex={0} onClick={() => flow.go(r.code)} onKeyDown={onActivateKey(() => flow.go(r.code))}>
          <span className="hc-c40-job-icon" aria-hidden>
            <Icon name={r.icon} size={24} />
          </span>
          <div className="hc-c40-tenant-row__text">
            <p className="hc-medium-semibold">{r.title}</p>
            <p className="hc-small hc-muted">{r.note}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
