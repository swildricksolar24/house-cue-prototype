import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Input } from '../../../components/Input/Input';
import { ListRow } from '../../../components/ListRow/ListRow';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { screenPath } from '../../prototype/journeys';
import { useDemoActions } from '../../prototype/DemoTools';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProCard, useProFrom } from './_pro-signup';
import './V22-portfolio-and-credentials.css';

/** Figma bios (web and phone word the English one differently) */
const BIO = {
  enWeb: 'Family-owned plumbers serving Tucson since 2009.',
  enMobile: 'Family-owned Tucson plumbers since 2009.',
  es: 'Plomeros familiares en Tucson desde 2009.',
};

/**
 * V22 Portfolio and credentials — Figma J2 mobile 215:9330, web 215:10242 (B6 masters 211:54186 / 211:54187).
 * A page of the pro app (Account), as drawn: vendor side nav / tab bar with Account active (the other sections aren't
 * built: greyed out). Optional before go-live: opened from the go-live checklist's "Portfolio and bio" row (V07), so the
 * breadcrumb / back go there. Bios start empty and "Pro Demo" fills in the Figma text; certifications and tags show as
 * drawn. Save (web) goes back to the checklist. Preview as homeowner / Preview profile have no screen yet: disabled.
 * Web columns stack in the signed-in 1024 area, as on the other app pages.
 * Review change: an "Account status" row (top of the web side column, top of the phone page) opens V38 Account status,
 * which Figma reaches only from V35's freeze branch. Below it, a "Compliance center" row (V37's own subtitle) opens V37.
 * Signed in, it opens from Account (V24 Settings) and those rows sit there; Save / back go to V24.
 */
export default function PortfolioAndCredentials(_: ScreenProps) {
  const { device } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const mobile = device === 'mobile';
  // Review change: a new pro (prototype/newUser.ts) has no photos, certifications or tags yet, and is setting up
  const fresh = inProSetup();
  const nothingYet = (what: string) => <p className="hc-medium hc-muted">{what}</p>;
  const [bioEn, setBioEn] = useState('');
  const [bioEs, setBioEs] = useState('');

  useDemoActions([
    {
      label: 'Pro Demo',
      onClick: () => {
        setBioEn(mobile ? BIO.enMobile : BIO.enWeb);
        setBioEs(BIO.es);
      },
    },
  ]);

  const checklist = `${screenPath('V07', 'pro')}${from ? `?from=${from}` : ''}`;
  // Review change: signed in (?from=signin) it opens from Account (V24 Settings, its "Profile and business details" row),
  // so Save / back go there; a new pro opens it from the go-live checklist and goes back there
  const signedIn = from === 'signin';
  const account = `${screenPath('V24', 'pro')}?from=signin`;
  const back = () => navigate(signedIn ? account : checklist);

  // Review change: the pro's standing (Suspended, as Figma's V38) and compliance documents; open V38 and V37. Signed in,
  // these rows live on Account (V24) instead.
  const keep = from ? `?from=${from}` : '';
  const status = signedIn ? null : (
    <>
      <Link className="hc-pro-row-link" to={`${screenPath('V38', 'pro')}${keep}`}>
        {fresh ? (
          <ListRow icon="clock" title="Account status" description="Setting up · not live yet" />
        ) : (
          <ListRow icon="error" title="Account status" description="Suspended since Nov 18, 2026" />
        )}
      </Link>
      <Link className="hc-pro-row-link" to={`${screenPath('V37', 'pro')}${keep}`}>
        <ListRow icon="caution" title="Compliance center" description="Licenses, insurance and background checks" />
      </Link>
    </>
  );

  const bios = (
    <>
      <Input label="Bio (English)" value={bioEn} onValueChange={setBioEn} />
      <Input label="Bio (Spanish)" value={bioEs} onValueChange={setBioEs} />
    </>
  );

  if (mobile) {
    return (
      <ProAppMobilePage appTitle="Profile" onBack={back}>
        <h1 className="hc-visually-hidden">Portfolio and credentials</h1>
        {status}
        <ImagePlaceholder label="Logo" />
        {bios}
        {!fresh && (
          <>
            <div className="hc-v22-pills">
              <StatusPill label="Veteran-owned" tone="neutral" />
              <StatusPill label="Spanish-speaking" tone="neutral" />
              <StatusPill label="24/7" tone="neutral" />
            </div>
            <ListRow title="Rheem Pro Partner" description="Self-reported · awaiting check" />
          </>
        )}
        <Button variant="secondary" fullWidth disabled>
          Preview profile
        </Button>
      </ProAppMobilePage>
    );
  }

  return (
    <ProAppWebPage
      title="Portfolio and credentials"
      subtitle="What homeowners see on your profile when they compare quotes"
      breadcrumb={
        signedIn ? (
          <ConsoleBreadcrumb parent="Account" parentTo={account} current="Portfolio and credentials" />
        ) : (
          <ConsoleBreadcrumb parent="Go-live checklist" parentTo={checklist} current="Portfolio and credentials" />
        )
      }
    >
      <div className="hc-web__cols">
        <div className="hc-web__col">
          {bios}
          <ProCard title="Before and after photos">
            {fresh ? nothingYet('No photos yet. Add before and after photos from your jobs.') : <ImagePlaceholder label="Water heater install · before / after" />}
            <p className="hc-small hc-muted">New photos are reviewed before they go live. Blur faces and addresses first.</p>
          </ProCard>
        </div>
        <div className="hc-web__col hc-v22-web__side">
          {status && <ProCard>{status}</ProCard>}
          <ProCard title="Certifications">
            {fresh ? (
              nothingYet('None yet. Licenses you upload in setup show here once they’re checked.')
            ) : (
              <>
                <ListRow title="Rheem Pro Partner" description="Self-reported · awaiting check" />
                <ListRow title="ROC 312845 · plumbing" description="Verified" />
              </>
            )}
          </ProCard>
          <ProCard title="Tags">
            {fresh ? (
              nothingYet('None yet.')
            ) : (
              <div className="hc-v22-pills">
                <StatusPill label="Veteran-owned" tone="neutral" />
                <StatusPill label="Spanish-speaking" tone="neutral" />
                <StatusPill label="24/7 emergency" tone="neutral" />
              </div>
            )}
          </ProCard>
          <div className="hc-pro-buttons">
            <Button onClick={back}>Save</Button>
            <Button variant="secondary" disabled>
              Preview as homeowner
            </Button>
          </div>
        </div>
      </div>
    </ProAppWebPage>
  );
}
