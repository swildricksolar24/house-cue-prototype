import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Icon } from '../../../components/Icon/Icon';
import type { IconName } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { useDemoActions } from '../../prototype/DemoTools';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import { isNewUser, NEW_HOME_ADDRESS, setNewHome } from '../../prototype/newUser';
import { addProperties, setSignupAddresses, splitAddress } from '../../prototype/portfolio';
import type { ScreenProps } from '../registry';
import { getSavedHome, LANDLORD_STEPS, OnboardingStepper, saveHome, TextLink, WebCard } from './_onboarding';
import './C04-home-profile-setup.css';

type Option = { id: string; title: string; description: string; icon: IconName };

const ownerOptions: Option[] = [
  { id: 'me', title: 'Me', description: 'I live here or own it', icon: 'home' },
  { id: 'care', title: 'Someone I help care for', description: 'A parent or relative. You choose who owns the account.', icon: 'users' },
];

// Review change: Rental properties I own first (was second, under My home)
const rentalOptions: Option[] = [
  { id: 'rental', title: 'Rental properties I own', description: 'Add one or several; tenants report issues to you', icon: 'home' },
  { id: 'mine', title: 'My home', description: 'I live here', icon: 'home' },
  { id: 'help', title: 'A home I help with', description: 'Caregiver or co-owner', icon: 'home' },
];

type Detail = { id: string; label: string; value: string; example: string };

/**
 * Review change: the card is broken into numbered steps. Step 1 (home address) comes first; the later steps stay
 * disabled (dimmed, not focusable) until an address is entered.
 */
function NumberedStep({ n, title, done, disabled, children }: { n: number; title: string; done?: boolean; disabled?: boolean; children: ReactNode }) {
  return (
    <section
      className={['hc-c04-step', disabled && 'hc-c04-step--disabled'].filter(Boolean).join(' ')}
      aria-disabled={disabled || undefined}
      inert={disabled || undefined}
    >
      <h2 className="hc-c04-step__head">
        <span className="hc-c04-step__num" aria-hidden>
          {done ? <Icon name="check" size={16} /> : n}
        </span>
        <span className="hc-h4">
          <span className="hc-visually-hidden">Step {n}: </span>
          {title}
        </span>
      </h2>
      {children}
    </section>
  );
}

// The demo home's details (2218 W Palm Ln), as Figma draws them; each one's example is the blank field's placeholder
const mobileDetails: Detail[] = [
  { id: 'type', label: 'Home type · county records', value: 'Single-family', example: 'Single-family' },
  { id: 'size', label: 'Size · county records', value: '1,850 sq ft', example: '1,850 sq ft' },
  { id: 'year', label: 'Year built · county records', value: '1978', example: '1978' },
  { id: 'cooling', label: 'Cooling and heating · likely', value: 'Heat pump', example: 'Heat pump' },
  { id: 'water', label: 'Water Heater · likely', value: 'Gas, tank', example: 'Gas, tank' },
  { id: 'pool', label: 'Pool', value: 'Yes', example: 'Yes or no' },
];

const webDetails: Detail[] = [
  { id: 'type', label: 'Home type · county records', value: 'Single-family', example: 'Single-family' },
  { id: 'size', label: 'Size · county records', value: '1,850 sq ft', example: '1,850 sq ft' },
  { id: 'year', label: 'Year built · county records', value: '1978', example: '1978' },
  { id: 'systems', label: 'Systems · likely', value: 'Heat pump · gas water heater · pool', example: 'Heat pump · gas water heater · pool' },
];

/** Review change: the new homeowner's own home (1727 E Bushnell Ave), what the helper menu's New homeowner fills in */
const NEW_HOME_DETAILS: Record<string, string> = {
  type: 'Townhouse',
  size: '1,420 sq ft',
  year: '2004',
  cooling: 'Central AC, gas furnace',
  water: 'Electric, tank',
  pool: 'No',
  systems: 'Central AC · gas furnace · electric water heater',
};
const DEMO_HOME_DETAILS: Record<string, string> = Object.fromEntries([...mobileDetails, ...webDetails].map((d) => [d.id, d.value]));
const BLANK_DETAILS: Record<string, string> = Object.fromEntries([...mobileDetails, ...webDetails].map((d) => [d.id, '']));

/**
 * C04 Home profile setup — Figma onboarding mobile 215:11979 (address + who) → 4b Confirm details 230:35405,
 * web 215:14548 (one card); rental owner (landlord-portfolio) mobile 272:31781, web 272:32376.
 * "Branch: Address not found" 231:23837 draws the 4b Confirm details frame, so ?state=error opens on that step (mobile).
 *
 * Review change (shorter onboarding, Option A; prototype Figma file, page Onboarding, frames "A4a" / "A4b"): homeowner
 * onboarding is 3 steps and this is step 2. Two numbered parts: 1 Home address, 2 Is this right?. Typing shows address
 * suggestions; picking one confirms the address (no "Confirm address" button). "Who is this home for?" is behind the
 * "Setting this up for someone else?" link (Me is the default). The rental-owner variant is unchanged.
 */
export default function HomeProfileSetup({ variant }: ScreenProps) {
  const { device, screenState } = usePrototype();
  const flow = useFlow();
  const rental = variant === 'Home profile setup (rental owner)';
  const mobile = device === 'mobile';

  // Review change: the new landlord fills in an address of their own (Add property uses the same one)
  const sampleAddress = rental
    ? isNewUser('landlord')
      ? '2015 N Riverside Dr, Phoenix, AZ 85015'
      : '1418 E Roosevelt St, Phoenix, AZ 85006'
    : '2218 W Palm Ln, Phoenix, AZ 85015';
  // Coming back from the X05 location prompt with "Use my location" (?state=located): address filled and confirmed
  const located = !rental && (screenState as string) === 'located';
  // Review change: back from step 3 (Your agent), the home they confirmed comes back: address confirmed, their house
  // details as they left them, and on a phone the "Is this right?" part open. Opened from step 3 with nothing kept
  // (step 3 opened directly), the demo home is filled in so the house details still show (?from=agent)
  const [params] = useSearchParams();
  const fromAgent = params.get('from') === 'agent';
  const saved =
    !rental && !located && screenState !== 'error'
      ? (getSavedHome() ??
        (fromAgent
          ? {
              address: isNewUser('homeowner') ? NEW_HOME_ADDRESS : sampleAddress,
              // Review change: a new homeowner's details stay blank (was the demo home's)
              details: isNewUser('homeowner') ? BLANK_DETAILS : DEMO_HOME_DETAILS,
              who: 'me',
            }
          : null))
      : null;
  const [who, setWho] = useState(saved?.who ?? (rental ? 'rental' : 'me'));
  // Review decision: the address starts empty and is required; Continue stays disabled until it's filled
  const [address, setAddress] = useState(located ? sampleAddress : (saved?.address ?? ''));
  const [stage, setStage] = useState<'address' | 'confirm'>((!rental && screenState === 'error') || saved ? 'confirm' : 'address');
  // Review change: the house details start blank for every user, as fields to type in (was the demo home's details,
  // 1,850 sq ft, 1978 and so on, shown as public records for any address). The helper menu's fill-in fills them, and
  // then they show as rows with Edit, as the public-records lookup would. They're optional: Continue needs the address.
  const [details, setDetails] = useState<Record<string, string>>(() => saved?.details ?? BLANK_DETAILS);
  const [filledIn, setFilledIn] = useState(() => Object.values(saved?.details ?? {}).some((v) => v.trim() !== ''));
  const [editing, setEditing] = useState<string | null>(null);
  // Rental owner: the extra property addresses added with "Add another property"
  const [moreAddresses, setMoreAddresses] = useState<string[]>([]);
  // "Setting this up for someone else?" opens the who options (Me is the default)
  const [showWho, setShowWho] = useState(false);

  // Review change: the address must be confirmed before "Who is this home for?" and "Is this right?" open;
  // the record details are only filled in once it's confirmed. Editing the address un-confirms it.
  const [confirmed, setConfirmed] = useState((!rental && screenState === 'error') || located || !!saved);
  // X05 (location prompt) sits after this step in the journey as its branch, so Continue skips it to C06
  // Review change: the new homeowner's home is the address they confirmed here (prototype/newUser.ts)
  const finish = () => {
    if (isNewUser('homeowner')) setNewHome(address);
    saveHome({ address, details, who });
    flow.go('C06');
  };
  const changeAddress = (v: string) => {
    setAddress(v);
    setConfirmed(false);
    setEditing(null);
  };
  const confirmAddress = (value = address) => {
    setAddress(value);
    setDetails(BLANK_DETAILS);
    setFilledIn(false);
    setConfirmed(true);
  };
  // The helper menu's fill-in: the address (confirmed) and its details; New homeowner gets their own home, Current
  // homeowner the demo home
  const fillHome = () => {
    const fresh = isNewUser('homeowner');
    setAddress(fresh ? NEW_HOME_ADDRESS : sampleAddress);
    setConfirmed(true);
    setDetails(fresh ? NEW_HOME_DETAILS : DEMO_HOME_DETAILS);
    setFilledIn(true);
    setEditing(null);
  };

  const addressOk = address.trim().length >= 5;
  const street = address.split(',')[0].trim();
  const recordsNote = filledIn
    ? `We filled these in from public records for ${street || 'your home'}. Fix anything that’s off.`
    : 'Add a few details about your home. You can change them later.';

  useDemoActions(
    rental
      ? stage === 'address'
        ? // Review change: the landlord sign-up (rental owner) fills as the landlord demo
          [{ label: 'Landlord Demo', onClick: () => setAddress(sampleAddress) }]
        : []
      : // Review change: fills the address and the house details (also on the phone's Is this right? screen); the new
        // homeowner gets their own home, not Marty's
        [{ label: 'Homeowner Demo', onClick: fillHome }],
  );

  const options = (list: Option[]) => (
    <div role="radiogroup" aria-label="Who is this home for?" className="hc-onb-stack">
      {list.map((o) => (
        <OptionCard key={o.id} icon={o.icon} title={o.title} description={o.description} selected={who === o.id} onClick={() => setWho(o.id)} />
      ))}
    </div>
  );

  const addressInput = (label: string) => (
    <Input
      label={label} required
      placeholder="Start typing an address"
      value={address}
      onValueChange={rental ? setAddress : changeAddress}
      trailingAction={rental ? undefined : <Icon name="location" size={20} label="Address lookup" />}
    />
  );

  // Blank: a field per detail (the label without "· county records"), the example as placeholder. Filled in from the
  // helper menu: rows with Edit
  const detailRows = (list: Detail[]) =>
    !filledIn ? (
      <div className="hc-onb-stack">
        {list.map((d) => (
          <Input
            key={d.id}
            label={d.label.split(' · ')[0]}
            placeholder={`e.g. ${d.example}`}
            value={details[d.id]}
            onValueChange={(v) => setDetails((s) => ({ ...s, [d.id]: v }))}
          />
        ))}
      </div>
    ) : (
    <div>
      {list.map((d) =>
        editing === d.id ? (
          <div key={d.id} className="hc-c04-edit">
            <Input
              label={d.label}
              value={details[d.id]}
              onValueChange={(v) => setDetails((s) => ({ ...s, [d.id]: v }))}
              onKeyDown={(e) => e.key === 'Enter' && setEditing(null)}
              autoFocus
              trailingAction={
                <button type="button" className="hc-c04-done" onClick={() => setEditing(null)}>
                  Done
                </button>
              }
            />
          </div>
        ) : (
          <DetailRow key={d.id} label={d.label} value={details[d.id] || 'Not added'} onAction={() => setEditing(d.id)} />
        ),
      )}
    </div>
    );

  const bookingBanner = (
    <Banner title="Booking is live here">
      Phoenix and Tucson homes can get quotes and book pros. Your record and reminders work anywhere.
    </Banner>
  );

  /* ---------- Rental owner (landlord-portfolio step 1) ---------- */
  // Review change: "Add another property" adds another address field under the first (was "Add several at once", which
  // skipped ahead); each added field can be removed. The added fields are optional: Continue needs the first one only.
  // Continue keeps every address typed here for Add properties (C80), which adds them all
  // Review change: the new landlord (prototype/newUser.ts) goes straight to the Portfolio dashboard (C79), skipping Add
  // property: every address typed here is added as one vacant unit (units, tenants and budget are set on each
  // property's page), and the dashboard confirms how many were added
  const continueRental = () => {
    if (isNewUser('landlord')) {
      const list = [address, ...moreAddresses].map((a) => a.trim()).filter((a) => a.length > 0);
      const added = addProperties(
        list.map((a) => ({ ...splitAddress(a), units: 1, doors: ['vacant' as const] })),
        [],
      );
      flow.go('C79', `?added=${added}`);
      return;
    }
    setSignupAddresses([address, ...moreAddresses]);
    flow.goNext();
  };
  const addAnother = () => setMoreAddresses((list) => [...list, '']);
  const moreInputs = moreAddresses.map((value, i) => (
    <Input
      key={i}
      label={`Property ${i + 2} address`}
      placeholder="Start typing an address"
      value={value}
      onValueChange={(v) => setMoreAddresses((list) => list.map((a, j) => (j === i ? v : a)))}
      trailingAction={
        <button type="button" className="hc-c04-done" onClick={() => setMoreAddresses((list) => list.filter((_, j) => j !== i))}>
          Remove
        </button>
      }
    />
  ));
  if (rental) {
    if (mobile) {
      return (
        <MobileShell
          className="hc-onb-mobile"
          header={{ title: 'Properties' }}
          bottom={
            <BottomActions primaryLabel="Continue" onPrimary={continueRental} primaryDisabled={!addressOk} secondaryLabel="Add another property" onSecondary={addAnother} />
          }
        >
          {/* Review change: the landlord sign-up's labelled stepper (was the app bar's "4 of 4" and progress) */}
          <OnboardingStepper step={4} steps={LANDLORD_STEPS} />
          <h1 className="hc-h4">Who is this home for?</h1>
          {options(rentalOptions)}
          {addressInput('First property address')}
          {moreInputs}
          <Banner>Two or more rentals use the Portfolio plan: $9.99 a month + $2 per door.</Banner>
        </MobileShell>
      );
    }
    return (
      <WebShell layout="onboarding" className="hc-onb-web">
        <WebCard>
          <OnboardingStepper step={4} steps={LANDLORD_STEPS} />
          <h1 className="hc-h2">Properties</h1>
          <h2 className="hc-medium-semibold">Who is this home for?</h2>
          {options(rentalOptions)}
          {addressInput('First property address')}
          {moreInputs}
          <Button variant="secondary" fullWidth onClick={addAnother}>
            Add another property
          </Button>
          <Banner title="Portfolio plan">
            Two or more rentals use the Portfolio plan: $9.99 a month + $2 per door. One rental stays on membership with one tenant.
          </Banner>
          <div className="hc-onb-actions">
            <Button fullWidth onClick={continueRental} disabled={!addressOk}>
              Continue
            </Button>
          </div>
        </WebCard>
      </WebShell>
    );
  }

  /* ---------- Homeowner onboarding (step 3 of 4; Profile, C94, is step 2) ---------- */
  // Prototype address suggestions (same three as the Figma "A4a" frame); picking one confirms the address
  // Review change: the three sample addresses show only while they match what's typed; otherwise the address as typed is
  // the suggestion, so picking it keeps it (the Dashboard then shows that address). Before, the list was always the three
  // samples, so any typed address was replaced by 2218 W Palm Ln (or another sample) when picked.
  const typed = address.trim().replace(/\s+/g, ' ');
  const samples = ['2218 W Palm Ln, Phoenix, AZ 85015', '2218 W Palm Dr, Tucson, AZ 85705', '2218 W Palmaire Ave, Phoenix, AZ 85021'];
  const matching = samples.filter((a) => a.toLowerCase().includes(typed.toLowerCase()));
  const suggestions = matching.length ? matching : typed.length >= 5 ? [typed] : [];
  const showSuggestions = !confirmed && address.trim().length >= 3;
  const addressStep = (
    <NumberedStep n={1} title="Home address" done={confirmed}>
      {addressInput('Street, city and ZIP')}
      {showSuggestions && (
        <ul className="hc-c04-suggest" role="listbox" aria-label="Address suggestions">
          {suggestions.map((a) => {
            const [line1, ...rest] = a.split(', ');
            return (
              <li key={a} role="option" aria-selected={false}>
                <button type="button" onClick={() => confirmAddress(a)}>
                  <Icon name="location" size={20} />
                  <span>
                    <strong>{line1}</strong>
                    {rest.length > 0 && `, ${rest.join(', ')}`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {showSuggestions && <p className="hc-small hc-muted">Pick your address from the list to confirm it.</p>}
      {!confirmed && (
        <TextLink align="left" onClick={() => flow.go('X05')}>
          Use my current location
        </TextLink>
      )}
      {confirmed && (
        <TextLink align="left" underline={false} onClick={() => setShowWho((v) => !v)}>
          Setting this up for someone else?
        </TextLink>
      )}
      {confirmed && showWho && options(ownerOptions)}
    </NumberedStep>
  );
  const detailsStep = (list: Detail[]) => (
    <NumberedStep n={2} title="Is this right?" disabled={!confirmed}>
      {confirmed ? (
        <>
          <p className="hc-medium hc-muted">{recordsNote}</p>
          {detailRows(list)}
        </>
      ) : (
        <p className="hc-medium hc-muted">You can add your home’s details once you confirm your address.</p>
      )}
    </NumberedStep>
  );

  if (mobile) {
    if (stage === 'confirm') {
      return (
        <MobileShell
          className="hc-onb-mobile"
          header={{ title: 'Your home', onBack: () => setStage('address'), backInPage: true }}
          bottom={<BottomActions primaryLabel={filledIn ? 'Looks right' : 'Continue'} onPrimary={finish} />}
        >
          <OnboardingStepper step={3} />
          {detailsStep(mobileDetails)}
          {bookingBanner}
        </MobileShell>
      );
    }
    return (
      <MobileShell
        className="hc-onb-mobile"
        // Review change: Back returns to Your profile (C94, step 2)
        header={{ title: 'Your home', onBack: () => flow.go('C94') }}
        bottom={<BottomActions primaryLabel="Continue" onPrimary={() => setStage('confirm')} primaryDisabled={!confirmed} />}
      >
        <OnboardingStepper step={3} />
        <h1 className="hc-h3">Where’s your home?</h1>
        {addressStep}
      </MobileShell>
    );
  }

  return (
    <WebShell layout="onboarding" className="hc-onb-web">
      <WebCard>
        <OnboardingStepper step={3} />
        <h1 className="hc-h2">Where’s your home?</h1>
        {addressStep}
        {detailsStep(webDetails)}
        {bookingBanner}
        <div className="hc-onb-actions">
          <Button fullWidth onClick={finish} disabled={!confirmed}>
            Continue
          </Button>
          {/* Review change: Back returns to Your profile (C94, step 2) */}
          <Button variant="secondary" fullWidth onClick={() => flow.go('C94')}>
            Back
          </Button>
        </div>
      </WebCard>
    </WebShell>
  );
}
