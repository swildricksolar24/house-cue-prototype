import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { RequiredMark } from '../../../components/Input/Input';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { DataTable } from '../../../components/DataTable/DataTable';
import { ListRow } from '../../../components/ListRow/ListRow';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, ProChip, ProKeyValues, proSetupDone, ProTable, useProFrom } from './_pro-signup';
import './V41-service-metros.css';

type Metro = {
  name: string;
  status: string;
  areas: string;
  rates: string;
  /** Phone row */
  phoneTitle: string;
  phoneDescription: string;
  /** Side card (web) */
  details?: { areas: string; hours: string; surcharge: string };
};

/** As drawn */
const METROS: Metro[] = [
  {
    name: 'Tucson',
    status: 'Booking open',
    areas: '14 cities',
    rates: 'Set',
    phoneTitle: 'Tucson · home metro',
    phoneDescription: 'Booking open · 14 cities',
    details: { areas: '14 cities', hours: 'Your hours', surcharge: '$150' },
  },
  {
    name: 'Phoenix',
    status: 'Booking open',
    areas: 'None yet',
    rates: 'Not set',
    phoneTitle: 'Phoenix',
    phoneDescription: 'Booking open · add areas and rates',
    details: { areas: 'Add cities or a radius', hours: 'Same as Tucson', surcharge: '$150' },
  },
  { name: 'Dallas', status: 'Coming soon', areas: '—', rates: '—', phoneTitle: 'Dallas', phoneDescription: 'Coming soon · leads start when it opens' },
];

/** Metros a pro can add (not drawn): one in Arizona, one that needs another state's license */
const ADDABLE = [
  { name: 'Flagstaff', state: 'Arizona', license: false },
  { name: 'Las Vegas', state: 'Nevada', license: true },
];

/**
 * V41 Service metros — Figma W2 mobile / web masters 211:54190 / 211:54191 (section 69:2933; J2 Profile, area, rates &
 * availability 215:9921 / 215:11133). P1, Wave 2, under Account (Account active, as drawn).
 * Web: "Service metros · Areas, rates and hours for each metro you serve", the Metro / Status / Areas / Rates table, Add a
 * metro, the selected metro's card (Areas, Hours, Emergency surcharge, "Your score is shared across metros."), the Dallas
 * license warning and the Tucson note. Phone: the Tucson note, a row per metro, "Texas license needed", Add a metro.
 * Breadcrumb "Account / Service metros" (Account → V24); the phone's back goes to V24.
 * Review changes: the metro names in the table pick the side card (Figma shows Phoenix); the card's Edit areas and rates
 * opens V04 Trades, service area, pricing and Edit hours V05 Availability calendar; the Texas license warnings link to
 * V37 Compliance center; Emergency surcharge reads $150, the surcharge the emergency card shows on Today and Requests
 * (Figma: $95; the note's open question is whether it may differ per metro).
 * The note's key states: Add a metro (not drawn) picks a metro; a coming-soon metro saves interest ("leads at opening"),
 * one in another state asks for that state's license and insurance first (?state=add-metro opens it). Per-metro areas,
 * rates and hours are the side card. Figma marks Tucson "Booking open" while its note says Tucson leads start when Tucson
 * opens after the Phoenix beta: both kept as drawn.
 */
export default function ServiceMetros(_: ScreenProps) {
  const { device, screenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  const account = `${screenPath('V24', 'pro')}${keep}`;
  const compliance = `${screenPath('V37', 'pro')}${keep}`;

  const [selected, setSelected] = useState('Phoenix');
  const [adding, setAdding] = useState((screenState as string) === 'add-metro');
  const [pick, setPick] = useState<string | null>(null);
  const [added, setAdded] = useState<(typeof ADDABLE)[number][]>([]);

  const rows: Metro[] = [
    ...METROS,
    ...added.map((a) => ({
      name: a.name,
      status: 'Coming soon',
      areas: '—',
      rates: '—',
      phoneTitle: a.name,
      phoneDescription: 'Coming soon · leads start when it opens',
    })),
  ];
  const current = METROS.find((m) => m.name === selected) ?? METROS[1];

  // Review change: a new pro (prototype/newUser.ts) has no metros until the Trades, area and pricing step is done; then
  // only the area they set there (Tucson), whose leads start after the Phoenix beta
  if (inProSetup() && screenState === 'default') {
    const areaSet = proSetupDone().includes('V04');
    const areaStep = `${screenPath('V04', 'pro')}${keep}`;
    const body = areaSet ? null : (
      <StateBlock
        title="No service area yet"
        body="Add your trades, area and prices in setup and your metro shows here."
        actionLabel="Add your area"
        onAction={() => navigate(areaStep)}
      />
    );
    const note = <p className="hc-small hc-muted">Tucson leads start when Tucson booking opens after the Phoenix beta.</p>;
    if (mobile) {
      return (
        <ProAppMobilePage active="account" appTitle="Service metros" onBack={() => navigate(account)}>
          <h1 className="hc-visually-hidden">Service metros</h1>
          {body ?? (
            <>
              <ListRow icon="location" title="Tucson · home metro" description="Signed up · areas and rates from setup" />
              {note}
            </>
          )}
        </ProAppMobilePage>
      );
    }
    return (
      <ProAppWebPage
        active="account"
        title="Service metros"
        subtitle="Areas, rates and hours for each metro you serve"
        breadcrumb={<ConsoleBreadcrumb parent="Account" parentTo={account} current="Service metros" />}
      >
        {body ?? (
          <>
            <ProTable head={['Metro', 'Status', 'Areas', 'Rates']} rows={[['Tucson', 'Signed up', 'From setup', 'Set']]} />
            {note}
          </>
        )}
      </ProAppWebPage>
    );
  }
  const lastAdded = added[added.length - 1];

  const add = () => {
    const metro = ADDABLE.find((a) => a.name === pick);
    if (!metro) return;
    setAdded((a) => [...a, metro]);
    setAdding(false);
    setPick(null);
  };

  const tucsonNote = (
    <Banner tone="info">
      Tucson leads start when Tucson booking opens after the Phoenix beta. Meanwhile you can rate Phoenix proof photos for fee
      credits.
    </Banner>
  );

  const addedNote = lastAdded && (
    <Banner tone={lastAdded.license ? 'warning' : 'success'} title={`Interest saved · ${lastAdded.name}`}>
      {lastAdded.license
        ? `Leads start when ${lastAdded.name} opens. Add a ${lastAdded.state} license and insurance first.`
        : `Leads start when ${lastAdded.name} opens. We email you then.`}{' '}
      {lastAdded.license && (
        <Link className="hc-v41-link hc-focus-ring" to={compliance}>
          Add a license
        </Link>
      )}
    </Banner>
  );

  const addPanel = adding && (
    <ProCard title={<>Add a metro<RequiredMark /></>}>
      <div className="hc-pro-chips" role="group" aria-label="Metro">
        {ADDABLE.filter((a) => !added.some((x) => x.name === a.name)).map((a) => (
          <ProChip key={a.name} label={`${a.name} · coming soon`} selected={pick === a.name} onClick={() => setPick(a.name)} />
        ))}
      </div>
      {pick && ADDABLE.find((a) => a.name === pick)?.license && (
        <p className="hc-small hc-muted">{`${pick} needs a Nevada license and insurance first.`}</p>
      )}
      <div className="hc-pro-buttons">
        <Button disabled={!pick} onClick={add}>
          Add
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setAdding(false);
            setPick(null);
          }}
        >
          Cancel
        </Button>
      </div>
    </ProCard>
  );
  const addButton = !adding && ADDABLE.some((a) => !added.some((x) => x.name === a.name)) && (
    <div>
      <Button fullWidth={mobile} onClick={() => setAdding(true)}>
        Add a metro
      </Button>
    </div>
  );

  // Review change: the metros (the web table and the phone's rows) go through the shared DataTable: search, sort by a
  // column, filter by Status and Rates, and drag the web columns into another order. The metro names still pick the
  // side card.
  const metroTable = (renderList?: (shown: Metro[]) => ReactNode) => (
    <DataTable<Metro>
      id="pro-service-metros"
      label="metros"
      layout={renderList ? 'list' : 'table'}
      renderList={renderList}
      rows={rows}
      rowKey={(m) => m.name}
      rowClassName={(m) => (m.name === selected ? 'is-selected' : undefined)}
      searchText={(m) => [m.phoneTitle, m.phoneDescription].join(' ')}
      wrapClassName="hc-pro-table hc-v41-table"
      columns={[
        {
          key: 'metro',
          label: 'Metro',
          className: 'hc-medium-semibold',
          value: (m) => m.name,
          render: (m) =>
            METROS.some((x) => x.name === m.name && x.details) ? (
              <button type="button" className="hc-v41-pick hc-focus-ring" aria-pressed={m.name === selected} onClick={() => setSelected(m.name)}>
                {m.name}
              </button>
            ) : (
              m.name
            ),
        },
        { key: 'status', label: 'Status', filter: true, value: (m) => m.status, render: (m) => m.status },
        { key: 'areas', label: 'Areas', value: (m) => m.areas, render: (m) => m.areas },
        { key: 'rates', label: 'Rates', filter: true, value: (m) => m.rates, render: (m) => m.rates },
      ]}
    />
  );

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage active="account" appTitle="Service metros" onBack={() => navigate(account)}>
        <h1 className="hc-visually-hidden">Service metros</h1>
        {tucsonNote}
        {addedNote}
        {metroTable((shown) => (
          <div>
            {shown.map((m) => (
              <ListRow key={m.name} icon="check" title={m.phoneTitle} description={m.phoneDescription} />
            ))}
          </div>
        ))}
        <Banner tone="warning" title="Texas license needed">
          Add a Texas license and insurance before Dallas leads start.{' '}
          <Link className="hc-v41-link hc-focus-ring" to={compliance}>
            Add a license
          </Link>
        </Banner>
        {addPanel}
        {addButton}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="account"
      title="Service metros"
      subtitle="Areas, rates and hours for each metro you serve"
      breadcrumb={<ConsoleBreadcrumb parent="Account" parentTo={account} current="Service metros" />}
    >
      {addedNote}
      <div className="hc-v41-web__cols hc-web__cols">
        <div className="hc-web__col">
          {metroTable()}
          {addPanel}
          {addButton}
        </div>
        <div className="hc-web__col">
          <ProCard title={current.name}>
            <ProKeyValues
              rows={[
                { key: 'Areas', value: current.details?.areas ?? '—' },
                { key: 'Hours', value: current.details?.hours ?? '—' },
                { key: 'Emergency surcharge', value: current.details?.surcharge ?? '—' },
              ]}
            />
            <p className="hc-small hc-muted">Your score is shared across metros.</p>
            <div className="hc-pro-buttons">
              <Button variant="secondary" leadingIcon="edit" onClick={() => navigate(`${screenPath('V04', 'pro')}${keep}`)}>
                Edit areas and rates
              </Button>
              <Button variant="secondary" leadingIcon="edit" onClick={() => navigate(`${screenPath('V05', 'pro')}${keep}`)}>
                Edit hours
              </Button>
            </div>
          </ProCard>
          <Banner tone="warning">
            Dallas needs a Texas license and insurance first.{' '}
            <Link className="hc-v41-link hc-focus-ring" to={compliance}>
              Add a license
            </Link>
          </Banner>
        </div>
      </div>
      {tucsonNote}
    </ProAppWebPage>
  );
}
