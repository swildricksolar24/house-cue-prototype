import { useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { useDemoActions, VERIFY_CODE } from '../../prototype/DemoTools';
import { useFlow } from '../../prototype/flow';
import { getActiveUser } from '../../prototype/journeys';
import type { ScreenProps } from '../registry';
import { TextLink } from '../homeowner/_onboarding';
import { SupportGatePage } from './_console';
import './SS01-staff-sign-in.css';

/**
 * SS01 Staff sign-in — Figma web 214:43 (J3 Support, SW1). Company sign-in (SSO), then the two-factor code; the code
 * signs in once it's complete and opens the policy (SS19). Prototype: SSO just marks the step done; any 6 digits (or
 * an 8-character backup code) work. The code starts blank; "Fill in 6-digit code" on the helper menu fills both.
 * Review change: or sign in with your username or email and password (Figma: SSO only, "no password here"). Any
 * username, or an email that looks like one, and any password work; an email that doesn't look like one says so.
 * Blank to start; Support Demo on the helper menu fills both. Either way, two-factor follows, on its own screen (Figma:
 * one card): "Signed in as …", the code, the backup code, and "Not you? Sign in another way" back to the first screen.
 * "Fill in 6-digit code" on the first screen signs in with SSO and fills the code.
 * Review change: a muted line under the SSO button says which account it uses (Figma: the button alone). The button
 * stays medium, the same size and font as Sign in.
 * Review change (redesign): a 440px sign-in column with a step label under the card ("Support console · Step 1 of 3",
 * Before you start being step 3; "Admin console · Step 1 of 2" on the admin sign-in, which has no policy step; review change: no logo, and the label was above the title); both buttons full width; the staff-account and password notes, and on
 * two-factor the lost-device note and "Not you?", move under the card with icons. "Signed in as …" is a tinted status
 * line at the top of the two-factor card.
 * Review change: two-factor has a "Verify and continue" button (Figma: none; the code signed in by itself once it was
 * complete). It's off until the code is complete; Enter works too.
 */
export default function StaffSignIn(_: ScreenProps) {
  const flow = useFlow();
  /** How you signed in: company SSO, or the username or email you used */
  const [signedIn, setSignedIn] = useState<null | { sso: true } | { user: string }>(null);
  const sso = !!signedIn;
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const [userError, setUserError] = useState<string | null>(null);
  const [backup, setBackup] = useState(false);
  const [code, setCode] = useState('');

  const clean = backup ? code.replace(/[^a-z0-9]/gi, '') : code.replace(/\D/g, '');
  const complete = clean.length === (backup ? 8 : 6);

  const signInWithPassword = () => {
    const u = user.trim();
    if (u.includes('@') && !/^\S+@\S+\.\S+$/.test(u)) return setUserError('Enter a username or a full email, like name@housecue.ai');
    setUserError(null);
    setSignedIn({ user: u });
  };

  const admin = getActiveUser() === 'admin';

  useDemoActions([
    ...(sso
      ? []
      : [
          {
            // Review change: on the admin sign-in it's Admin Demo and fills in Dana Ortiz, the super-admin (was Support Demo)
            label: admin ? 'Admin Demo' : 'Support Demo',
            onClick: () => {
              setUser(admin ? 'owner@housecue.example' : 'rsantos');
              setPassword(admin ? 'admin-demo-1' : 'support-demo-1');
              setUserError(null);
            },
          },
        ]),
    {
      label: VERIFY_CODE,
      onClick: () => {
        setSignedIn((v) => v ?? { sso: true });
        setBackup(false);
        setCode('246810');
      },
    },
  ]);

  const consoleName = admin ? 'Admin console' : 'Support console';
  /** Support has three steps (sign in, two-factor, Before you start); the admin sign-in has two */
  const steps = admin ? 2 : 3;

  // Review change: two steps on their own screens: sign in, then two-factor (Figma: both on one card)
  if (signedIn) {
    return (
      <SupportGatePage
        narrow
        eyebrow={`${consoleName} · Step 2 of ${steps}`}
        title="Two-factor"
        subtitle="Two-factor is required for every session."
        after={
          <>
            <p className="hc-support-gate__note">
              <Icon name="shield" size={16} />
              Lost your device? Any admin can reset your two-factor.
            </p>
            <TextLink
              underline={false}
              onClick={() => {
                setSignedIn(null);
                setCode('');
                setBackup(false);
              }}
            >
              Not you? Sign in another way
            </TextLink>
          </>
        }
      >
        <Card className="hc-ss01-card" padding="large" gap={4}>
          <p className="hc-ss01-done hc-small" role="status">
            <Icon name="check" size={16} />
            {'user' in signedIn ? `Signed in as ${signedIn.user}` : 'Signed in with your company account'}
          </p>
          <form
            className="hc-ss01-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (complete) flow.goNext();
            }}
          >
            <Input
              key={backup ? 'backup' : 'app'}
              label={backup ? 'Backup code' : '6-digit code'}
              type={backup ? 'text' : 'code'}
              placeholder={backup ? 'XXXX-XXXX' : '••••••'}
              value={code}
              onValueChange={(v) => setCode(backup ? v.slice(0, 9) : v.replace(/\D/g, '').slice(0, 6))}
              helper={
                backup
                  ? 'Enter one of the backup codes you saved when two-factor was set up'
                  : 'Enter the 6-digit code from your authenticator app'
              }
              className="hc-ss01-code"
            />
            <Button type="submit" fullWidth disabled={!complete}>
              Verify and continue
            </Button>
          </form>
          <TextLink
            underline={false}
            onClick={() => {
              setBackup((b) => !b);
              setCode('');
            }}
          >
            {backup ? 'Use my authenticator app' : 'Use a backup code'}
          </TextLink>
        </Card>
      </SupportGatePage>
    );
  }

  return (
    <SupportGatePage
      narrow
      eyebrow={`${consoleName} · Step 1 of ${steps}`}
      title="HouseCue staff console"
      subtitle="Sign in with your company account, or your username or email."
      after={
        <>
          <p className="hc-support-gate__note">
            <Icon name="users" size={16} />
            Staff accounts are created by an admin. There is no self sign-up.
          </p>
          <p className="hc-support-gate__note">
            <Icon name="lock" size={16} />
            Forgot your password? Any admin can reset it. Two-factor comes next.
          </p>
        </>
      }
    >
      <Card className="hc-ss01-card" padding="large" gap={4}>
        <div className="hc-support-gate__sso">
          <Button className="hc-ss01-sso" fullWidth onClick={() => setSignedIn({ sso: true })}>
            Continue with company sign-in (SSO)
          </Button>
          <p className="hc-small hc-muted">Use the HouseCue work account you use for email and calendar.</p>
        </div>
        <p className="hc-ss01-or hc-small hc-muted">or</p>
        <form
          className="hc-ss01-form"
          onSubmit={(e) => {
            e.preventDefault();
            signInWithPassword();
          }}
        >
          <Input
            label="Username or email"
            value={user}
            onValueChange={(v) => {
              setUser(v);
              setUserError(null);
            }}
            autoComplete="username"
            error={userError ?? undefined}
          />
          <Input label="Password" type="password" value={password} onValueChange={setPassword} />
          <Button
            type="submit"
            variant="secondary"
            className="hc-ss01-sso"
            fullWidth
            disabled={!user.trim() || !password}
          >
            Sign in
          </Button>
        </form>
      </Card>
    </SupportGatePage>
  );
}
