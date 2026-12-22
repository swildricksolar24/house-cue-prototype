import { useLocation, useNavigate } from 'react-router-dom';
import { screenPath } from '../../prototype/journeys';
import { useCurrentHome } from '../../prototype/HomeContext';

/**
 * Review change: the home's records live on My Home (C95), not under the Dashboard: links to the home's rooms,
 * appliances and documents open its tabs, and an appliance opens as a pop-up on the Appliances tab (?item=<id>). Use
 * these in place of links to Rooms and materials (C63), Systems and appliances (C05), the item page (C23) or Documents
 * (C24) on their own.
 */
// Review change: Plan and Projects ('jobs') tabs after Appliances: each property's own upkeep and projects
export type HomeTab = 'property' | 'rooms' | 'appliances' | 'plan' | 'jobs' | 'budget' | 'documents' | 'suggestions' | 'people' | 'settings';

/** My Home on one of its tabs, with any extra search ("&add=1") */
export const homeTab = (tab: HomeTab, extra = '') => `${screenPath('C95', 'homeowner')}?tab=${tab}${extra}`;

/** Review change: Properties, the list of the homeowner's properties (My Home with no tab) */
export const propertiesPath = () => screenPath('C95', 'homeowner');

/** The start of a breadcrumb inside a property: Properties / <property name> (its page) */
export const propertyCrumb = (name: string) => ({ parent: 'Properties', parentTo: propertiesPath(), trail: [{ label: name, to: homeTab('property') }] });

/**
 * Review change: an appliance is its own page (C23, was a pop-up on the Appliances tab), under the property. Where it was
 * opened from sets its breadcrumb, its Previous and Next and where Back goes: a room (`room`: that room's appliances), all
 * properties' Appliances (`all`), else the property's Appliances tab. `tab`: start on one of its tabs (documents …).
 */
export type ItemFrom = { room?: string; all?: boolean; tab?: string; /** Review change: opened from a task: its page (path and search) and number, for the breadcrumb and Back */ task?: { back: string; ref: string } };
export const itemPath = (id: string, from: ItemFrom = {}) =>
  `${screenPath('C23', 'homeowner')}?item=${id}${from.task ? `&from=task&back=${encodeURIComponent(from.task.back)}&tref=${from.task.ref}` : from.room ? `&from=room&room=${from.room}` : from.all ? '&from=all' : ''}${from.tab ? `&itab=${from.tab}` : ''}`;

/** Review change: a room's page (C64), on one of its tabs */
export const roomPath = (room: string, tab?: string, task?: ItemFrom['task']) =>
  `${screenPath('C64', 'homeowner')}?room=${room}${tab ? `&tab=${tab}` : ''}${task ? `&from=task&back=${encodeURIComponent(task.back)}&tref=${task.ref}` : ''}`;

/** Opens an appliance's page (from Appliances for all properties, ?all=appliances, it remembers that) */
export function useOpenItem() {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const allView = pathname === screenPath('C95', 'homeowner') && new URLSearchParams(search).get('all') === 'appliances';
  return (id: string, tab?: string) => navigate(itemPath(id, { all: allView, tab }));
}

type Crumb = { label: string; to?: string; onClick?: () => void };
/**
 * Review change: the start of a breadcrumb for a page under a property: Properties / <property> / … With one property
 * there's no Properties list, so it starts at the property: <property> / … Spread the result into ConsoleBreadcrumb.
 */
export function usePropertyCrumbs() {
  const onlyHome = useCurrentHome().homes.length <= 1;
  return (property: string, trail: Crumb[]) =>
    onlyHome
      ? { parent: property, parentTo: homeTab('property'), trail }
      : { parent: 'Properties', parentTo: propertiesPath(), trail: [{ label: property, to: homeTab('property') }, ...trail] };
}
