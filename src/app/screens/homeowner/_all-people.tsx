import { useNavigate } from 'react-router-dom';
import { Explainer } from '../../shells/Explainer';
import { useCurrentHome } from '../../prototype/HomeContext';
import { propertyName } from '../../prototype/homeNickname';
import { screenPath } from '../../prototype/journeys';
import { useNewUser } from '../../prototype/newUser';
import { getPeople, usePeopleChanged } from '../../prototype/propertyPeople';
import { getHomeRole, usePropertiesChanged } from '../../prototype/properties';
import { usePrototype } from '../../prototype/PrototypeContext';
import { tenantsOf, useRentalsChanged } from '../../prototype/rentals';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { plural } from '../../format';
import { PeopleTable, type PeopleRow } from './_people-table';
import './_all-properties.css';

/**
 * Review change: People (web menu, under Documents, for a homeowner with two or more properties; C95 ?all=people):
 * everyone the homeowner's own active properties are shared with (not properties shared with them), in one list:
 * co-owners, caregivers and property managers (prototype/propertyPeople.ts) and a long-term rental's tenants
 * (prototype/rentals.ts), each with the property. A row opens that property's People and access, where they're invited, changed or removed.
 */
export function AllPeoplePage() {
  const { device } = usePrototype();
  const navigate = useNavigate();
  const { activeHomes, setHomeId } = useCurrentHome();
  const fresh = useNewUser() === 'homeowner';
  usePeopleChanged();
  useRentalsChanged();
  usePropertiesChanged();

  const open = (homeId: string) => () => {
    setHomeId(homeId);
    navigate(`${screenPath('C95', 'homeowner')}?tab=people`);
  };
  const owned = activeHomes.filter((h) => getHomeRole(fresh, h) === 'Owner');
  const rows: PeopleRow[] = owned.flatMap((h) => {
    const property = propertyName(fresh, h);
    const shared = getPeople(fresh, h.id).map(
      (p): PeopleRow => ({
        id: `${h.id}-${p.id}`,
        name: `${p.name} ${p.lastName}`,
        detail: p.email,
        role: p.role,
        property,
        status: p.invited ? `Invited ${p.invitedOn ?? ''}`.trim() : 'Active',
        pending: p.invited,
        onOpen: open(h.id),
      }),
    );
    const tenants = tenantsOf(fresh, h.id).map(
      (t, i): PeopleRow => ({
        id: `${h.id}-tenant-${i}`,
        name: t.name,
        detail: t.email,
        role: 'Tenant',
        property,
        status: t.invited ? 'Invited' : 'Active',
        pending: t.invited,
        onOpen: open(h.id),
      }),
    );
    return [...shared, ...tenants];
  });
  const summary = `All your properties · ${plural(owned.length, 'property', 'properties')} · ${plural(rows.length, 'person', 'people')}`;
  const note = 'Open someone to change their role or access on that property, or to invite someone there.';
  const body = rows.length ? (
    <PeopleTable id="all-people" rows={rows} />
  ) : (
    <p className="hc-medium hc-muted hc-all-props__empty">None of your properties is shared yet. Open a property’s People and access to invite someone.</p>
  );

  if (device === 'mobile')
    return (
      <MobileShell header={{ title: 'People', showBack: false }} tab="house" className="hc-all-props">
        <Explainer k="people" />
        <p className="hc-small hc-muted">{summary}</p>
        {body}
      </MobileShell>
    );

  return (
    <WebShell nav="people" className="hc-all-props">
      <div className="hc-web">
        <header className="hc-all-props__page-head">
          <h1 className="hc-h2">People</h1>
          <Explainer k="people" />
          <p className="hc-medium hc-muted">{summary}</p>
          <p className="hc-small hc-muted">{note}</p>
        </header>
        {body}
      </div>
    </WebShell>
  );
}
