import type { ReactNode } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { useCurrentHome } from '../../prototype/HomeContext';
import { propertyName } from '../../prototype/homeNickname';
import { useNewUser } from '../../prototype/newUser';
import { getHomeTypes, usePropertiesChanged } from '../../prototype/properties';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { AccountHome } from '../../data/sample';
import { Embedded } from '../../shells/Embedded';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import AddSystems from './C05-add-systems';
import DocumentVault, { homeDocCount } from './C24-document-vault';
import { homeTab, type HomeTab } from './_home-links';
import { HOME_RECORDS, RecordsTab } from './_home-records';
import { ItemDialog } from './_item-dialog';
import { homeItemsFor, listOrder, useItemsChanged } from './_items';
import { plural } from '../../format';
import './_all-properties.css';

export type AllKind = 'appliances' | 'documents' | 'records';

const TITLES: Record<AllKind, string> = { appliances: 'Appliances', documents: 'Documents', records: 'Records' };

/**
 * Review change: the menu's Appliances, Documents and Records open this page (My Home with ?all=<kind>): that kind of
 * record for every one of the homeowner's properties, one section per property, without a property's header (title,
 * summary line) or its tabs, which are only on a property's own page (the Property menu item). Each section's Open
 * Property goes to that property's page on the same tab. The prototype's sample records belong to the first property;
 * the others have none yet. An appliance opens its pop-up here (?all=appliances&item=<id>).
 */
export function AllPropertiesPage({ kind }: { kind: AllKind }) {
  const { device } = usePrototype();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { homes, setHomeId } = useCurrentHome();
  const fresh = useNewUser() === 'homeowner';
  useItemsChanged();
  usePropertiesChanged();
  const title = TITLES[kind];
  const dataHome = homes[0];

  const openItemId = kind === 'appliances' ? params.get('item') : null;
  const goItem = (id: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('item', id);
        return next;
      },
      { replace: true, state: location.state },
    );
  const closeItem = () => {
    if ((location.state as { itemDialog?: boolean } | null)?.itemDialog) return navigate(-1);
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('item');
        return next;
      },
      { replace: true },
    );
  };

  const records = !fresh;
  const count =
    kind === 'appliances' ? plural(homeItemsFor(fresh).length, 'appliance') : kind === 'documents' ? plural(homeDocCount(fresh), 'document') : plural(records ? HOME_RECORDS.length : 0, 'record');
  const openProperty = (h: AccountHome) => {
    setHomeId(h.id);
    navigate(homeTab(kind as HomeTab));
  };

  const content: Record<AllKind, ReactNode> = {
    appliances: (
      <Embedded>
        <AddSystems variant="" />
      </Embedded>
    ),
    documents: (
      <Embedded>
        <DocumentVault variant="" />
      </Embedded>
    ),
    records: records ? <RecordsTab /> : null,
  };

  const sections = homes.map((h) => {
    const name = propertyName(fresh, h);
    const types = getHomeTypes(fresh, h.id);
    const address = `${h.address}, ${h.city}${h.zip ? ` ${h.zip}` : ''}`;
    const body = h.id === dataHome?.id ? content[kind] : null;
    return (
      <section key={h.id} className="hc-all-props__group" aria-label={name}>
        <header className="hc-all-props__head">
          <span className="hc-all-props__icon" aria-hidden>
            <Icon name="house" size={24} />
          </span>
          <div className="hc-all-props__name">
            <h2 className="hc-large-bold">{name}</h2>
            <p className="hc-small hc-muted">{name === h.address ? `${h.city}${h.zip ? ` ${h.zip}` : ''}` : address}</p>
          </div>
          {types.length > 0 && device !== 'mobile' && (
            <span className="hc-all-props__types">
              {types.map((t) => (
                <StatusPill key={t} label={t} tone={t === 'Primary Residence' ? 'success' : 'info'} />
              ))}
            </span>
          )}
          <Button variant="link" size="small" onClick={() => openProperty(h)}>
            Open Property
          </Button>
        </header>
        {body ?? <p className="hc-medium hc-muted hc-all-props__empty">No {title.toLowerCase()} for this property yet.</p>}
      </section>
    );
  });

  const dialog = openItemId && <ItemDialog current={openItemId} ids={listOrder(homeItemsFor(fresh))} onGo={goItem} onClose={closeItem} />;

  if (device === 'mobile')
    return (
      <MobileShell header={{ title, showBack: false }} tab="house" className="hc-all-props">
        <p className="hc-small hc-muted">All your properties · {count}</p>
        {sections}
        {dialog}
      </MobileShell>
    );

  return (
    <WebShell nav={kind} className="hc-all-props">
      <div className="hc-web">
        <header className="hc-all-props__page-head">
          <h1 className="hc-h2">{title}</h1>
          <p className="hc-medium hc-muted">
            All your properties · {plural(homes.length, 'property', 'properties')} · {count}
          </p>
        </header>
        {sections}
      </div>
      {dialog}
    </WebShell>
  );
}
