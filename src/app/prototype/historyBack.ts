import { useLocation, useNavigate } from 'react-router-dom';
import { getActiveUser, screenPath, type UserKey } from './journeys';

/**
 * Review change: one Back for every page: it returns to the page you were on before (browser history). With nothing
 * before it in this tab (a pasted link, a fresh tab), it goes to the user's home page instead.
 */

/** Each user's home page: where Back goes when there's no page to go back to */
export const HOME_SCREEN: Record<UserKey, string> = { homeowner: 'C08', landlord: 'C79', tenant: 'C84', pro: 'V08', support: 'SS02', admin: 'AD01' };

/** Whether this tab has an earlier page in the app to go back to (React Router numbers its history entries) */
export const canGoBack = () => ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0;

/**
 * For hand-wired back buttons: go back in history when there's somewhere to go, else run the button's own fallback
 * (its parent page). Plain function, so it works anywhere a handler is built.
 */
export const backOr = (fallback: () => void) => () => (canGoBack() ? window.history.back() : fallback());

/** Address parameters that only change how a page shows (prototype controls), never which page it is */
const DISPLAY_PARAMS = ['theme', 'device', 'state', 'demo'];
/** …and ones that pick a tab or open a pop-up on the same page */
const IN_PAGE_PARAMS = ['tab', 'item'];

/**
 * Review change: whether the address is one of the menu's own pages (a base page), e.g. Dashboard, Appliances, Settings.
 * It matches a menu path when the path is the same and every parameter the menu path has is there with its value; any
 * other parameter makes it a page under it, except display ones and (not for `strict` paths) a tab or a pop-up. A
 * strict path is a menu page that shares its address with pages under it told apart by ?tab= (Property: the Properties
 * list, and a property's page with its tabs).
 */
export function isBasePage(pathname: string, search: string, basePaths: string[], strict: string[] = []) {
  const current = new URLSearchParams(search);
  return basePaths.some((p) => {
    const [path, query = ''] = p.split('?');
    if (path !== pathname) return false;
    const own = new URLSearchParams(query);
    for (const [k, v] of own) if (current.get(k) !== v) return false;
    const allowed = [...DISPLAY_PARAMS, ...(strict.includes(p) ? [] : IN_PAGE_PARAMS)];
    for (const k of current.keys()) if (!own.has(k) && !allowed.includes(k)) return false;
    return true;
  });
}

/**
 * Back for the current page, plus whether to show it. Review change: hidden on the menu's own pages (`basePaths`, see
 * isBasePage; was shown everywhere but the home page); elsewhere it goes to the previous page, or with nothing before
 * it in this tab (a pasted link) to `fallback` (the page's menu section), else the user's home page.
 */
export function useHistoryBack({ basePaths = [], strict = [], fallback }: { basePaths?: string[]; strict?: string[]; fallback?: string } = {}) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const home = screenPath(HOME_SCREEN[getActiveUser()]);
  const base = pathname === home.split('?')[0] && !canGoBack() ? true : isBasePage(pathname, search, basePaths, strict);
  return {
    show: !base,
    goBack: () => (canGoBack() ? navigate(-1) : navigate(fallback ?? home)),
  };
}
