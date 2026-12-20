import { useLocation, useNavigate } from 'react-router-dom';
import { Icon, type IconName } from '../../components/Icon/Icon';
import { useNewUser } from '../prototype/newUser';
import { useAccountSettingsPath } from './AccountSwitcher';
import { HelpMenuButton } from './HelpMenu';
import { useUnseen, type NewsKey } from './navNews';

/**
 * Review change: icon buttons at the bottom of the web side menu, before the collapse button, in this order: Messages
 * and Calendar (the homeowner's; they were menu items, and they're for every property: each property's own are on its
 * page), Help (it opens the Help menu, shells/HelpMenu.tsx, and is highlighted on C32) and Settings (the open account's
 * settings page, C34 or V24; it replaced the menu's Account item). Dark Mode is only in Settings now. Messages, Calendar
 * and Help show a red dot when there's something new (navNews.ts). Each is highlighted while you're on its page. Their
 * names show in the menu's tooltip.
 */
export function SideNavTools({
  helpTo,
  helpActive = false,
  settingsActive = false,
  messagesTo,
  calendarTo,
  active,
}: {
  helpTo?: string;
  helpActive?: boolean;
  settingsActive?: boolean;
  messagesTo?: string;
  calendarTo?: string;
  /** Which of Messages and Calendar is the page you're on */
  active?: NewsKey;
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const fresh = useNewUser() === 'homeowner';
  const settings = useAccountSettingsPath();
  const onSettings = settingsActive || pathname === settings;
  const onHelp = helpActive || (!!helpTo && pathname === helpTo.split('?')[0]);
  const unseen = { messages: useUnseen('messages', fresh), calendar: useUnseen('calendar', fresh) };
  const tool = (key: NewsKey, label: string, icon: IconName, to?: string) => {
    if (!to) return null;
    const on = active === key;
    const dot = unseen[key] && !on;
    return (
      <button
        type="button"
        className={['hc-side-nav__toggle hc-help-trigger', on && 'is-active'].filter(Boolean).join(' ')}
        onClick={() => navigate(to)}
        aria-label={dot ? `${label}, something new` : label}
        aria-current={on ? 'page' : undefined}
        data-tip={label}
      >
        <Icon name={icon} size={20} />
        {dot && <span className="hc-help-trigger__dot" aria-hidden />}
      </button>
    );
  };
  return (
    <>
      {tool('messages', 'Messages', 'chat', messagesTo)}
      {tool('calendar', 'Calendar', 'schedule', calendarTo)}
      {helpTo && <HelpMenuButton active={onHelp} />}
      <button
        type="button"
        className={['hc-side-nav__toggle', onSettings && 'is-active'].filter(Boolean).join(' ')}
        onClick={() => navigate(settings)}
        aria-label="Settings"
        aria-current={onSettings ? 'page' : undefined}
        data-tip="Settings"
      >
        <Icon name="settings" size={20} />
      </button>
    </>
  );
}
