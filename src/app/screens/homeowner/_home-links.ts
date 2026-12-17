import { useLocation, useNavigate } from 'react-router-dom';
import { screenPath } from '../../prototype/journeys';

/**
 * Review change: the home's records live on My Home (C95), not under the Dashboard: links to the home's rooms,
 * appliances and documents open its tabs, and an appliance opens as a pop-up on the Appliances tab (?item=<id>). Use
 * these in place of links to Rooms and materials (C63), Systems and appliances (C05), the item page (C23) or Documents
 * (C24) on their own.
 */
// Review change: Plan and Projects ('jobs') tabs after Appliances: each property's own upkeep and projects
export type HomeTab = 'property' | 'rooms' | 'appliances' | 'plan' | 'jobs' | 'documents' | 'rental' | 'people' | 'settings';

/** My Home on one of its tabs, with any extra search ("&add=1") */
export const homeTab = (tab: HomeTab, extra = '') => `${screenPath('C95', 'homeowner')}?tab=${tab}${extra}`;

/** Review change: Properties, the list of the homeowner's properties (My Home with no tab) */
export const propertiesPath = () => screenPath('C95', 'homeowner');

/** The start of a breadcrumb inside a property: Properties / <property name> (its page) */
export const propertyCrumb = (name: string) => ({ parent: 'Properties', parentTo: propertiesPath(), trail: [{ label: name, to: homeTab('property') }] });

/** An appliance: My Home's Appliances tab with its pop-up open */
export const itemPath = (id: string) => homeTab('appliances', `&item=${id}`);

/** Marks an appliance pop-up opened from My Home itself, so closing it steps back instead of adding a page */
export const ITEM_DIALOG_STATE = { itemDialog: true };

/** Opens an appliance's pop-up on My Home (from anywhere; on My Home it just opens over the tab) */
export function useOpenItem() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const onHome = pathname === screenPath('C95', 'homeowner');
  // Review change: on Appliances for all properties (?all=appliances) the pop-up opens there, not on a property's tab
  const allView = onHome && new URLSearchParams(search).get('all') === 'appliances';
  return (id: string) => navigate(allView ? `${pathname}?all=appliances&item=${id}` : itemPath(id), onHome ? { state: ITEM_DIALOG_STATE } : undefined);
}
