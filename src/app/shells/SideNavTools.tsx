import { useLocation, useNavigate } from 'react-router-dom';
import { Icon } from '../../components/Icon/Icon';
import { usePrototype } from '../prototype/PrototypeContext';
import { useAccountSettingsPath } from './AccountSwitcher';

/**
 * Review change: icon buttons at the bottom of the web side menu, before the collapse button, in this order: Help (C32;
 * it replaced the menu's Help item), Settings (the open account's settings page, C34 or V24; it replaced the menu's
 * Account item) and Dark Mode / Light Mode (whichever isn't on, as in the account drop-down). Each is highlighted while you're on its
 * page. Their names show in the menu's tooltip.
 */
export function SideNavTools({ helpTo, helpActive = false, settingsActive = false }: { helpTo?: string; helpActive?: boolean; settingsActive?: boolean }) {
  const { theme, setTheme } = usePrototype();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const settings = useAccountSettingsPath();
  const themeLabel = theme === 'dark' ? 'Light Mode' : 'Dark Mode';
  const onSettings = settingsActive || pathname === settings;
  const onHelp = helpActive || (!!helpTo && pathname === helpTo.split('?')[0]);
  return (
    <>
      {helpTo && (
        <button
          type="button"
          className={['hc-side-nav__toggle', onHelp && 'is-active'].filter(Boolean).join(' ')}
          onClick={() => navigate(helpTo)}
          aria-label="Help"
          aria-current={onHelp ? 'page' : undefined}
          data-tip="Help"
        >
          <Icon name="help" size={20} />
        </button>
      )}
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
      <button
        type="button"
        className="hc-side-nav__toggle"
        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        aria-label={themeLabel}
        data-tip={themeLabel}
      >
        <Icon name={theme === 'dark' ? 'light-mode' : 'dark-mode'} size={20} />
      </button>
    </>
  );
}
