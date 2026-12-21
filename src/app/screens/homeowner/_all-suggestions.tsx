import { useNavigate } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { useCurrentHome } from '../../prototype/HomeContext';
import { propertyName } from '../../prototype/homeNickname';
import { screenPath } from '../../prototype/journeys';
import { useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { plural } from '../../format';
import { SuggestionsPage, useSuggestionsWaiting } from './_task-suggestions';
import './_all-properties.css';

/**
 * Review change: Suggestions (web menu, under Documents, for a homeowner with two or more properties; C95
 * ?all=suggestions): the agent's suggestions for every property, under each property's name with a link to it. Only
 * the sample home with records has any yet. A property's own Suggestions stay in its menu's Tools.
 */
export function AllSuggestionsPage() {
  const { device } = usePrototype();
  const navigate = useNavigate();
  const { activeHomes, recordsHomeId, inactive, setHomeId } = useCurrentHome();
  const fresh = useNewUser() === 'homeowner';
  const waiting = useSuggestionsWaiting();
  const withSuggestions = activeHomes.filter((h) => h.id === recordsHomeId && !inactive[h.id]);
  const mobile = device === 'mobile';
  const summary = `All your properties · ${plural(withSuggestions.length ? waiting : 0, 'suggestion')} waiting`;
  const open = (homeId: string) => {
    setHomeId(homeId);
    navigate(`${screenPath('C95', 'homeowner')}?tab=suggestions`);
  };
  const body = withSuggestions.length ? (
    withSuggestions.map((h) => (
      <section key={h.id} className="hc-all-props__group">
        <div className="hc-all-props__group-head">
          <h2 className="hc-h4">{propertyName(fresh, h)}</h2>
          <Button size="small" variant="secondary" onClick={() => open(h.id)}>
            Open Property
          </Button>
        </div>
        <SuggestionsPage project="?from=plan&prop=plan" mobile={mobile} />
      </section>
    ))
  ) : (
    <p className="hc-medium hc-muted hc-all-props__empty">No suggestions yet. Your agent suggests things once a property has its rooms and appliances.</p>
  );

  if (mobile)
    return (
      <MobileShell header={{ title: 'Suggestions', showBack: false }} tab="house" className="hc-all-props">
        <p className="hc-small hc-muted">{summary}</p>
        {body}
      </MobileShell>
    );

  return (
    <WebShell nav="suggestions" className="hc-all-props">
      <div className="hc-web">
        <header className="hc-all-props__page-head">
          <h1 className="hc-h2">Suggestions</h1>
          <p className="hc-medium hc-muted">{summary}</p>
        </header>
        {body}
      </div>
    </WebShell>
  );
}
