import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { useCurrentHome } from '../../prototype/HomeContext';
import { propertyName } from '../../prototype/homeNickname';
import { useNewUser } from '../../prototype/newUser';
import './_property-scope.css';

/**
 * Review change: Messages and Calendar for one property (?home=<id>), opened from the icons by the property's title
 * (C95). The sample messages and calendar items are the first property's; another property has none yet.
 */
export function usePropertyScope() {
  const [params] = useSearchParams();
  const { homes, recordsHomeId } = useCurrentHome();
  const id = params.get('home');
  const home = id ? homes.find((h) => h.id === id) : undefined;
  return { home, hasRecords: !home || home.id === recordsHomeId, multiple: homes.length > 1 };
}

/** The line under the title: which property, and All Properties (the side menu's Messages or Calendar) when there are more */
export function PropertyScopeBar({ allTo, what }: { allTo: string; what: string }) {
  const { home, multiple } = usePropertyScope();
  const fresh = useNewUser() === 'homeowner';
  const navigate = useNavigate();
  if (!home) return null;
  return (
    <div className="hc-scope-bar">
      <p className="hc-small hc-muted">
        {what} for {propertyName(fresh, home)}, {home.city} {home.zip}
      </p>
      {multiple && (
        <Button variant="secondary" size="small" leadingIcon="house" onClick={() => navigate(allTo)}>
          All Properties
        </Button>
      )}
    </div>
  );
}
