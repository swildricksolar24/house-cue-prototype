import { useState } from 'react';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { useDemoActions } from '../../prototype/DemoTools';
import { useFlow } from '../../prototype/flow';
import { getNewOwnerProfile, NEW_PEOPLE, saveNewOwnerProfile, splitName, type ThemePref } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { OnboardingStepper, WebCard } from './_onboarding';
import './C94-your-profile.css';

export const LANGUAGES = ['English', 'Español'];
export const THEME_LABELS: Record<ThemePref, string> = { device: 'Match my device', light: 'Light', dark: 'Dark' };

/**
 * C94 Your profile — no Figma frame yet. Review change: the new homeowner's sign-up gets a Profile step after Account
 * (step 2 of 4: Account · Profile · Your home · Your agent) with the details on Account's Profile card (C34): full
 * name (required; sign-up never asked for a name; review change: one Full name, was First name and Last name), the email and phone typed on sign-up (shown, not asked again),
 * language and theme. The theme switches the prototype as it's picked. Saved for the visit (prototype/newUser.ts), so
 * Account's Profile card and the pages that greet the homeowner use them. The name starts blank; New homeowner on the
 * helper menu fills it in (Lorraine Baines). Continue goes to Your home (C04); no Back (the account already exists).
 */
export default function YourProfile(_: ScreenProps) {
  const { device, setTheme } = usePrototype();
  const flow = useFlow();
  const mobile = device === 'mobile';
  // What this homeowner already gave (sign-up's email and phone; their own entries when they come back from Your home)
  const [saved] = useState(getNewOwnerProfile);
  const [name, setName] = useState(`${saved.firstName ?? ''} ${saved.lastName ?? ''}`.trim());
  const [language, setLanguage] = useState(saved.language ?? 'English');
  const [theme, setThemePref] = useState<ThemePref>(saved.theme ?? 'device');
  const [touched, setTouched] = useState(false);

  // Theme actually switches the prototype; "Match my device" follows the OS setting (as on Account)
  const applyTheme = (pref: ThemePref) => {
    setThemePref(pref);
    setTheme(pref === 'device' ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : pref);
  };

  useDemoActions([
    {
      label: 'Homeowner Demo',
      onClick: () => setName(`${NEW_PEOPLE.homeowner.firstName} ${NEW_PEOPLE.homeowner.lastName}`),
    },
  ]);

  const ready = name.trim() !== '';
  const next = () => {
    if (!ready) return setTouched(true);
    // Saved as first name (Home's greeting) and the rest (credits show the last initial)
    saveNewOwnerProfile({ ...splitName(name), language, theme });
    flow.go('C04');
  };

  const required = (text: string) => (
    <>
      {text}
      <span className="hc-c94-required" aria-hidden>
        {' '}*
      </span>
    </>
  );
  const form = (
    <>
      <p className="hc-medium hc-muted">This is how your agent and pros will know you. You can change it any time in Account.</p>
      <Input
        label={required('Full name')}
        value={name}
        onValueChange={setName}
        autoComplete="name"
        required
        onBlur={() => setTouched(true)}
        error={touched && !name.trim() ? 'Enter your full name' : undefined}
      />
      {/* The email and phone from sign-up: shown, not asked again */}
      <div className="hc-c94-contact">
        <DetailRow label="Email" value={saved.email || 'Not added'} />
        <DetailRow label="Phone" value={saved.phone || 'Not added'} />
        <p className="hc-small hc-muted">From your sign-up. Change them any time in Account.</p>
      </div>
      <Select
        label="Language"
        value={language}
        onValueChange={setLanguage}
        options={LANGUAGES.map((l) => ({ value: l, label: l }))}
      />
      <Select
        label="Theme"
        value={theme}
        onValueChange={(v) => applyTheme(v as ThemePref)}
        options={Object.entries(THEME_LABELS).map(([value, label]) => ({ value, label }))}
      />
    </>
  );

  if (mobile) {
    return (
      <MobileShell
        className="hc-onb-mobile"
        header={{ title: 'Your profile', showBack: false }}
        bottom={<BottomActions primaryLabel="Continue" onPrimary={next} primaryDisabled={!ready} />}
      >
        <OnboardingStepper step={2} />
        <h1 className="hc-h3">About you</h1>
        {form}
      </MobileShell>
    );
  }

  return (
    <WebShell layout="onboarding" className="hc-onb-web">
      <WebCard>
        <OnboardingStepper step={2} />
        <h1 className="hc-h2">About you</h1>
        {form}
        <div className="hc-onb-actions">
          <Button fullWidth onClick={next} disabled={!ready}>
            Continue
          </Button>
        </div>
      </WebCard>
    </WebShell>
  );
}
