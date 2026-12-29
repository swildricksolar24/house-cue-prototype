import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import type { HomeownerNavKey } from '../../../components/TabBar/TabBar';
import { usePropertyAddress } from '../../prototype/homeNickname';
import { Icon, type IconName } from '../../../components/Icon/Icon';
import { useSearchParams } from 'react-router-dom';
import { screenPath } from '../../prototype/journeys';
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
 * - Permits (C77), Improvements (C66, was Improvement Cost Log) and Health Report (C72): the property's Documents, or
 *   every property's when they were opened from the main menu's Documents (?from=all, useDocumentsPlace)
 * - Money Saved (C51): a card on the Dashboard
 * Each page's breadcrumb, menu item, phone tab and back follow its new place.
 */
export type RecordPlace = 'property' | 'plan' | 'budget' | 'documents' | 'all-documents' | 'dashboard';

/** Review change: opened from a property's Documents, a page stays in that property; from the main menu's, under it */
export const useDocumentsPlace = (): RecordPlace => (useSearchParams()[0].get('from') === 'all' ? 'all-documents' : 'documents');

const PLACE_NAV: Record<RecordPlace, HomeownerNavKey> = { property: 'house', plan: 'plan', budget: 'budget', documents: 'house', 'all-documents': 'documents', dashboard: 'home' };
/** The phone's tab: Documents isn't on the phone's tab bar, so its pages sit under Property there */
const PLACE_TAB: Record<RecordPlace, 'house' | 'plan' | 'home'> = { property: 'house', plan: 'plan', budget: 'house', documents: 'house', 'all-documents': 'house', dashboard: 'home' };
const PLACE_LABEL: Record<Exclude<RecordPlace, 'property' | 'documents'>, string> = { plan: 'Tasks', budget: 'Budget', 'all-documents': 'Documents', dashboard: 'Dashboard' };

/** The menu item a record page highlights */
export const recordNav = (place: RecordPlace) => PLACE_NAV[place];
/** The phone tab a record page shows as current */
export const recordTab = (place: RecordPlace) => PLACE_TAB[place];
/** Where a record page's back goes when there's no page before it */
// Review change: a Budget page goes back to its property's Budget tab
export const recordBack = (place: RecordPlace) => (place === 'property' || place === 'budget' || place === 'documents' ? homeTab(place) : homeownerPaths[PLACE_NAV[place]]);

/** A record page's breadcrumb: Properties / <property> / <page>, else Plan, Documents or Dashboard / <page> */
export function RecordsCrumb({ place, current }: { place: RecordPlace; current: string }) {
  const propName = usePropertyAddress();
  if (place === 'property') return <ConsoleBreadcrumb {...propertyCrumb(propName)} current={current} />;
  if (place === 'documents') {
    const crumb = propertyCrumb(propName);
    return <ConsoleBreadcrumb {...crumb} trail={[...crumb.trail, { label: 'Documents', to: homeTab('documents') }]} current={current} />;
  }
  return <ConsoleBreadcrumb parent={PLACE_LABEL[place]} parentTo={recordBack(place)} current={current} />;
}

export type RecordLink = { code: string; title: string; note: string; icon: IconName };

/** Rows that open the pages made from the documents: an icon, the title and what's in it. `all`: from every property's */
export function RecordLinks({ links, all, onOpen }: { links: RecordLink[]; all?: boolean; onOpen: (path: string) => void }) {
  return (
    <div className="hc-c40-tenant-list hc-record-links">
      {links.map((r) => {
        const open = () => onOpen(`${screenPath(r.code, 'homeowner')}?from=${all ? 'all' : 'property'}`);
        return (
          <div key={r.code} className="hc-c40-tenant-row hc-c40-tenant-row--link" role="link" tabIndex={0} onClick={open} onKeyDown={onActivateKey(open)}>
            <span className="hc-c40-job-icon" aria-hidden>
              <Icon name={r.icon} size={24} />
            </span>
            <div className="hc-c40-tenant-row__text">
              <p className="hc-medium-semibold">{r.title}</p>
              <p className="hc-small hc-muted">{r.note}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
