import { useNavigate } from 'react-router-dom';
import { screenPath } from '../../prototype/journeys';

/**
 * Review change: Back on the tenant's screens returns to the page they came from (their Home, Account, the agent chat),
 * not the previous step of the tenant journey. The journey order (Home → Report → Access → Job tracker) made Back on
 * Access windows open Report an issue. Opened directly (no page before it in this tab), Back goes to the tenant Home.
 */
export function useTenantBack() {
  const navigate = useNavigate();
  return () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate(screenPath('C84', 'tenant'));
  };
}
