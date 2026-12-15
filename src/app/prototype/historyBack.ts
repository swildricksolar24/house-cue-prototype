import { useLocation, useNavigate } from 'react-router-dom';
import { getActiveUser, screenPath, type UserKey } from './journeys';

/**
 * Review change: one Back for every page: it returns to the page you were on before (browser history). With nothing
 * before it in this tab (a pasted link, a fresh tab), it goes to the user's home page instead.
 */

/** Each user's home page: where Back goes when there's no page to go back to */
export const HOME_SCREEN: Record<UserKey, string> = { homeowner: 'C08', landlord: 'C79', tenant: 'C84', pro: 'V08' };

/** Whether this tab has an earlier page in the app to go back to (React Router numbers its history entries) */
export const canGoBack = () => ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0;

/**
 * For hand-wired back buttons: go back in history when there's somewhere to go, else run the button's own fallback
 * (its parent page). Plain function, so it works anywhere a handler is built.
 */
export const backOr = (fallback: () => void) => () => (canGoBack() ? window.history.back() : fallback());

/** Back for the current page, plus whether to show it: hidden only on the home page when there's nothing before it */
export function useHistoryBack() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const home = screenPath(HOME_SCREEN[getActiveUser()]);
  const back = canGoBack();
  return {
    show: back || pathname !== home.split('?')[0],
    goBack: () => (canGoBack() ? navigate(-1) : navigate(home)),
  };
}
