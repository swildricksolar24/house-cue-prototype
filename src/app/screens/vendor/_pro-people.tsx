import { useNavigate } from 'react-router-dom';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { usePrototype } from '../../prototype/PrototypeContext';
import { plural } from '../../format';
import { PeopleTable, type PeopleRow } from '../homeowner/_people-table';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProNotLivePage, useProFrom } from './_pro-signup';
import { PRO_JOBS, proJobPath, type ProJobId } from './V12-job-detail';
import { useProPropertyLabel } from './_pro-property';

/** Invented people at the properties this pro works at: who books, pays, approves or lets them in */
const PEOPLE: { id: string; name: string; detail: string; role: string; property: string; status: string; job?: ProJobId }[] = [
  { id: 'pat', name: 'Pat Lopez', detail: '602-555-0131', role: 'Homeowner', property: PRO_JOBS['water-heater'].address, status: 'Books and pays', job: 'water-heater' },
  { id: 'sam', name: 'Sam Lopez', detail: '602-555-0164', role: 'Household member', property: PRO_JOBS['water-heater'].address, status: 'On-site contact', job: 'water-heater' },
  // The rental as V12 draws it: the landlord's manager pays, the tenant lets the pro in
  { id: 'corinne', name: 'Corinne Vasquez', detail: 'Manager, Mesa Verde Holdings', role: 'Landlord', property: PRO_JOBS.sink.address, status: 'Pays · approves changes', job: 'sink' },
  { id: 'marisol', name: 'Marisol Ortega', detail: '602-555-0148', role: 'Tenant', property: PRO_JOBS.sink.address, status: 'On-site contact', job: 'sink' },
  { id: 'marty', name: 'Marty McFly', detail: 'marty@example.com', role: 'Homeowner', property: '2218 W Palm Ln, Phoenix', status: 'Past customer' },
  { id: 'jennifer', name: 'Jennifer Parker', detail: 'jennifer@example.com', role: 'Co-owner', property: '2218 W Palm Ln, Phoenix', status: 'Past customer' },
];

/**
 * Review change: People in the pro's web menu (after Jobs; V11 ?view=people): everyone at the properties the pro works
 * at, in one list: homeowners, household members, landlords and tenants, with the property and what they do on the job
 * (books and pays, on-site contact, …). A row with a job opens it (V12). A pro who isn't live yet has no one here.
 */
export function ProPeoplePage() {
  const { device } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const propertyLabel = useProPropertyLabel();
  if (inProSetup())
    return <ProNotLivePage active="people" title="People" subtitle="Not live yet" emptyTitle="No people yet" body="Once you go live, the people at the properties you work at show up here." />;

  const rows: PeopleRow[] = PEOPLE.map((p) => ({
    ...p,
    onOpen: p.job ? () => navigate(proJobPath('V12', from, p.job!)) : undefined,
    // Review change: the pro's nickname for the property, else its primary contact, under the address
    propertyLabel: propertyLabel(p.property),
  }));
  const properties = new Set(PEOPLE.map((p) => p.property)).size;
  const summary = `Across ${plural(properties, 'property', 'properties')} · ${plural(rows.length, 'person', 'people')}`;
  const table = <PeopleTable id="pro-people" rows={rows} statusLabel="On the Job" />;

  if (device === 'mobile')
    return (
      <ProAppMobilePage active="jobs" appTitle="People">
        <p className="hc-small hc-muted">{summary}</p>
        {table}
      </ProAppMobilePage>
    );
  return (
    <ProAppWebPage active="people" title="People" subtitle={`${summary}. Open someone to go to their job.`} breadcrumb={<ConsoleBreadcrumb parent="People" current={null} />}>
      {table}
    </ProAppWebPage>
  );
}
