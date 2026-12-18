import type { ReactNode } from 'react';
import { Explainer } from '../../shells/Explainer';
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
import { BudgetBody } from './_budget';
import { ItemDialog } from './_item-dialog';
import { homeItemsFor, listOrder, useItemsChanged } from './_items';
import { plural } from '../../format';
import './_all-properties.css';

// Review change: Plan and Projects ('jobs') for all properties too: the menu's Plan (C11) and Projects (C40) show this
// page, one section per property, like Appliances and Documents; each property's page has its own Plan and Projects tabs
// Review change: Budget too (Coming Replacements and Savings)
export type AllKind = 'appliances' | 'documents' | 'plan' | 'jobs' | 'budget';

/** Review change: each page's Explainer mode snippet */
const EXPLAIN = { appliances: 'appliances', documents: 'documents', plan: 'tasks', jobs: 'projects', budget: 'budget' } as const;
const TITLES: Record<AllKind, string> = { appliances: 'Appliances', documents: 'Documents', plan: 'Tasks', jobs: 'Projects', budget: 'Budget' };
const EMPTY: Record<AllKind, string> = { appliances: 'No appliances', documents: 'No documents', plan: 'Nothing planned', jobs: 'No projects', budget: 'No replacements or savings' };
const MOBILE_TAB = { appliances: 'house', documents: 'house', plan: 'plan', jobs: 'jobs', budget: 'house' } as const;

/**
 * Review change: the menu's Appliances, Documents and Records open this page (My Home with ?all=<kind>): that kind of
 * record for every one of the homeowner's properties, one section per property, without a property's header (title,
 * summary line) or its tabs, which are only on a property's own page (the Property menu item). Each section's Open
 * Property goes to that property's page on the same tab. The prototype's sample records belong to the first property;
 * the others have none yet. An appliance opens its pop-up here (?all=appliances&item=<id>).
 */
export function AllPropertiesPage({ kind, body: kindBody }: { kind: AllKind; body?: ReactNode }) {
  const { device } = usePrototype();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  // Review change: active properties only (an inactive one's records are on its own page, from Properties); the sample
  // records belong to recordsHomeId (HomeContext), not just the first one listed
  const { activeHomes: homes, recordsHomeId, setHomeId } = useCurrentHome();
  const fresh = useNewUser() === 'homeowner';
  useItemsChanged();
  usePropertiesChanged();
  const title = TITLES[kind];
  const dataHome = homes.find((h) => h.id === recordsHomeId);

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

  const count = kind === 'appliances' ? plural(homeItemsFor(fresh).length, 'appliance') : kind === 'documents' ? plural(homeDocCount(fresh), 'document') : null;
  const openProperty = (h: AccountHome) => {
    setHomeId(h.id);
    navigate(homeTab(kind as HomeTab));
  };

  const content: Record<AllKind, ReactNode> = {
    // Plan and Projects bring their own screen (it's the page they're on, shown embedded)
    plan: kindBody,
    jobs: kindBody,
    budget: <BudgetBody />,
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
        {body ?? <p className="hc-medium hc-muted hc-all-props__empty">{EMPTY[kind]} for this property yet.</p>}
      </section>
    );
  });

  const dialog = openItemId && <ItemDialog current={openItemId} ids={listOrder(homeItemsFor(fresh))} onGo={goItem} onClose={closeItem} />;

  if (device === 'mobile')
    return (
      <MobileShell header={{ title, showBack: false }} tab={MOBILE_TAB[kind]} className="hc-all-props">
        <Explainer k={EXPLAIN[kind]} />
        <p className="hc-small hc-muted">All your properties{count ? ` · ${count}` : ''}</p>
        {sections}
        {dialog}
      </MobileShell>
    );

  return (
    <WebShell nav={kind} className="hc-all-props">
      <div className="hc-web">
        <header className="hc-all-props__page-head">
          <h1 className="hc-h2">{title}</h1>
          <Explainer k={EXPLAIN[kind]} />
          <p className="hc-medium hc-muted">
            All your properties · {plural(homes.length, 'property', 'properties')}
            {count ? ` · ${count}` : ''}
          </p>
        </header>
        {sections}
      </div>
      {dialog}
    </WebShell>
  );
}
