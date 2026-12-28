import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Input } from '../../../components/Input/Input';
import { Upload } from '../../../components/Upload/Upload';
import { plural } from '../../format';
import { useDemoActions } from '../../prototype/DemoTools';
import { screenPath } from '../../prototype/journeys';
import { useCompanyName } from '../../prototype/portfolio';
import { usePrototype } from '../../prototype/PrototypeContext';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { tenantLandlordConvo } from '../../messages/viewer';
import { addTenantRequest, requestTitle } from '../../prototype/tenantRequests';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { homeTab } from './_home-links';
import { useTenantBack } from './_tenant-back';
import './C13-request-a-service.css';

const TENANT_VARIANT = 'Report an issue (tenant mode)';
const CATEGORIES = ['Plumbing', 'HVAC', 'Electrical', 'Appliances', 'Pests', 'Locks'];

/**
 * C13 Request a service — Figma mobile 216:18644, web 216:19860 (J1 Request quotes step 2). Review change (simpler
 * Request Quotes): the homeowner's form is a pop-up over the page you're on (_request-quotes.tsx), so this address (a
 * draft's row, a breadcrumb, an old link) opens the page it belongs to with the pop-up on it.
 * Variant "Report an issue (tenant mode)" — Figma mobile 272:34220, web 272:35171 (Tenant journey step 4) is still a page.
 */
export default function RequestAService({ variant }: ScreenProps) {
  return variant === TENANT_VARIANT ? <TenantReport /> : <OpenRequest />;
}

/** The page behind the pop-up: the task, the property, Tasks, the Dashboard or Quotes */
function OpenRequest() {
  const [params] = useSearchParams();
  const from = params.get('from');
  const request = `request=${encodeURIComponent(params.toString())}`;
  const task = params.get('task');
  const to =
    from === 'home'
      ? `${screenPath('C08')}?${request}`
      : params.get('prop') || from === 'property'
        ? homeTab(params.get('prop') === 'plan' ? 'plan' : 'jobs', `${params.get('prop') === 'plan' ? '' : '&view=quotes'}&${request}`)
        : task && from !== 'jobs'
          ? `${screenPath('C12')}?task=${task}&${request}`
          : from === 'plan'
            ? `${screenPath('C11')}?${request}`
            : `${screenPath('C40')}?view=quotes&${request}`;
  return <Navigate to={to} replace />;
}

function TenantReport() {
  const company = useCompanyName();
  const { device } = usePrototype();
  // Review change: a report started from the tenant's agent chat (Send / Add photos) starts with what they wrote
  const [params] = useSearchParams();
  const described = params.get('describe');
  // Review change: opened from Jobs (New request, ?from=jobs) it sits under Jobs in the breadcrumb and the nav
  const fromJobs = params.get('from') === 'jobs';
  // Review change: opened from the agent chat's Send card (?from=agent) it sits under Agent instead
  const fromAgent = params.get('from') === 'agent';
  const crumbParent = fromJobs ? { label: 'Projects', code: 'C40', nav: 'jobs' as const } : fromAgent ? { label: 'Agent', code: 'C09', nav: 'agent' as const } : { label: 'Dashboard', code: 'C84', nav: 'home' as const };
  // Review change: the form starts blank for everyone (What's wrong?, Room or item and the photos empty); the sample
  // report (its answers and its 3 photos and a video) is the helper menu's Tenant Demo fill-in
  const [issue, setIssue] = useState(described ?? '');
  // From the chat the room isn't known yet, and no photos are attached (Figma 5. Tenant, T7)
  const [room, setRoom] = useState('');
  const [files, setFiles] = useState<File[] | null>(null);
  const [sampleFiles, setSampleFiles] = useState(false);
  useDemoActions([
    {
      label: 'Tenant Demo',
      onClick: () => {
        setIssue('Water under the kitchen sink; cabinet floor is wet');
        setRoom('Kitchen · sink');
        setFiles(null);
        setSampleFiles(true);
      },
    },
  ]);
  const [category, setCategory] = useState('Plumbing');
  // Review change: Back returns to where the report started (Home, Jobs, the agent chat)
  const back = useTenantBack();
  const navigate = useNavigate();
  const { persona } = useTenantInvite();
  // Review change: Send saves the request (it goes into Jobs as "With your landlord") and opens its status page, in place
  // of the form, so Back from there doesn't return to a form already sent (tenantRequests.ts, C18 ?request=)
  const send = () => {
    const from = fromJobs ? 'jobs' : fromAgent ? 'agent' : 'home';
    const attachments = files ? `${plural(files.length, 'file')}` : sampleFiles ? '3 photos · 1 video' : 'None';
    const r = addTenantRequest({ tenantId: persona.tenantId, title: requestTitle(issue, room), description: issue.trim(), room: room.trim(), category, attachments, from });
    // The report starts its own conversation with the landlord (Messages)
    tenantLandlordConvo(persona, { job: { id: r.id, title: r.title }, opening: { from: persona.tenantId, text: r.description || r.title } });
    navigate(`${screenPath('C18')}?request=${r.id}&from=${from}`, { replace: true });
  };

  const issueField = (
    <Input
      type="multiline"
      label="What’s wrong?" required
      rows={3}
      // Review change: the sample answer is the placeholder, shown while the field is empty
      placeholder="e.g. Water under the kitchen sink; cabinet floor is wet"
      value={issue}
      onValueChange={setIssue}
    />
  );

  const categories = (label: string) => (
    <div className="hc-c13-category">
      <p className="hc-medium-semibold" id="hc-c13-category-label">
        {label}
      </p>
      <ChipGroup role="radiogroup" aria-labelledby="hc-c13-category-label">
        {CATEGORIES.map((c) => (
          <Chip
            key={c}
            role="radio"
            aria-checked={category === c}
            className="hc-c13-chip" selected={category === c}
            onClick={() => setCategory(c)}
          >
            {c}
          </Chip>
        ))}
      </ChipGroup>
    </div>
  );

  // Review change (Figma 5. Tenant): an empty drop zone for photos or a video; the Tenant Demo fill-in adds the sample
  // report's attachments
  const upload =
    files || sampleFiles ? (
      <Upload
        state="done"
        fileName={files ? files[0].name : 'sink-leak.jpg'}
        meta={files ? `${plural(files.length, 'file')}` : '3 photos · 1 video'}
        onReplace={() => {
          setFiles(null);
          setSampleFiles(false);
        }}
      />
    ) : (
      <Upload accept="image/*,video/*" multiple hint="Up to 10 photos and 1 video" onFiles={setFiles} />
    );

  if (device === 'mobile') {
    return (
      <MobileShell
        role="tenant"
        header={{ title: 'Report an issue', onBack: back }}
        bottom={<BottomActions primaryLabel="Send to landlord" onPrimary={send} />}
      >
        {issueField}
        {categories('Category')}
        {upload}
        <p className="hc-small hc-muted">Your landlord gets this with the agent’s triage. You won’t see quotes or prices.</p>
      </MobileShell>
    );
  }

  return (
    <WebShell role="tenant" nav={crumbParent.nav}>
      {/* Review change (Figma 5. Tenant, T7): one card: what's wrong, room, category, photos, where it goes, Send */}
      <div className="hc-web">
        {/* Review change: breadcrumb back to the tenant Home, where this page is opened from */}
        <ConsoleBreadcrumb
          parent={crumbParent.label}
          parentTo={screenPath(crumbParent.code)}
          current="Report an issue"
        />
        <h1 className="hc-h2">Report an issue</h1>
        <Card className="hc-c13-tenant-form" padding="large" gap={3}>
          {issueField}
          <Input label="Room or item" placeholder="e.g. Kitchen · faucet" value={room} onValueChange={setRoom} />
          {categories('Category (allowed by your landlord)')}
          {upload}
          <Banner title="Goes to your landlord">
            The agent triages it and sends it to {company}. You won’t see quotes or prices.
          </Banner>
          <div className="hc-c13-tenant-form__actions">
            <Button onClick={send}>Send to {company}</Button>
          </div>
        </Card>
      </div>
    </WebShell>
  );
}
