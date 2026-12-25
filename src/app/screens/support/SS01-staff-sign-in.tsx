import { useEffect, useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { useDemoActions, VERIFY_CODE } from '../../prototype/DemoTools';
import { useFlow } from '../../prototype/flow';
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

  useDemoActions([
    ...(sso
      ? []
      : [
          {
            label: 'Support Demo',
            onClick: () => {
              setUser('rsantos');
              setPassword('support-demo-1');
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

  // The code signs in as soon as it's complete (there's no Verify button in Figma)
  useEffect(() => {
    if (!complete || !sso) return;
    const t = window.setTimeout(flow.goNext, 400);
    return () => window.clearTimeout(t);
  }, [complete, sso, flow.goNext]);

  // Review change: two steps on their own screens: sign in, then two-factor (Figma: both on one card)
  if (signedIn) {
    return (
      <SupportGatePage title="Two-factor" subtitle="Two-factor is required for every session.">
        <Card className="hc-ss01-card" gap={3}>
          <p className="hc-ss01-done hc-medium" role="status">
            <Icon name="check" size={20} />
            {'user' in signedIn ? `Signed in as ${signedIn.user}` : 'Signed in with your company account'}
          </p>
          <Input
            key={backup ? 'backup' : 'app'}
            label={backup ? 'Backup code' : '6-digit code'} required
            type={backup ? 'text' : 'code'}
            placeholder={backup ? 'XXXX-XXXX' : '••••••'}
            value={code}
            onValueChange={(v) => setCode(backup ? v.slice(0, 9) : v.replace(/\D/g, '').slice(0, 6))}
            helper={backup ? 'Enter one of the backup codes you saved when two-factor was set up' : 'Enter the 6-digit code from your authenticator app'}
            className="hc-ss01-code"
          />
          <TextLink
            align="left"
            underline={false}
            onClick={() => {
              setBackup((b) => !b);
              setCode('');
            }}
          >
            {backup ? 'Use my authenticator app' : 'Use a backup code'}
          </TextLink>
          <p className="hc-small hc-muted">Lost your device? Any admin can reset your two-factor.</p>
          <hr className="hc-ss01-rule" />
          <TextLink
            align="left"
            underline={false}
            onClick={() => {
              setSignedIn(null);
              setCode('');
              setBackup(false);
            }}
          >
            Not you? Sign in another way
          </TextLink>
        </Card>
      </SupportGatePage>
    );
  }

  return (
    <SupportGatePage title="HouseCue staff console" subtitle="Sign in with your company account, or your username or email.">
      <Card className="hc-ss01-card" gap={3}>
        <Button className="hc-ss01-sso" onClick={() => setSignedIn({ sso: true })}>
          Continue with company sign-in (SSO)
        </Button>
        <p className="hc-ss01-or hc-small hc-muted">or</p>
        <form
          className="hc-ss01-form"
          onSubmit={(e) => {
            e.preventDefault();
            signInWithPassword();
          }}
        >
          <Input
            label="Username or email" required
            value={user}
            onValueChange={(v) => {
              setUser(v);
              setUserError(null);
            }}
            autoComplete="username"
            error={userError ?? undefined}
          />
          <Input label="Password" required type="password" value={password} onValueChange={setPassword} />
          <Button type="submit" variant="secondary" className="hc-ss01-sso" disabled={!user.trim() || !password}>
            Sign in
          </Button>
        </form>
        <p className="hc-small hc-muted">
          Staff accounts are created by an admin. There is no self sign-up. Forgot your password? Any admin can reset it.
          Two-factor comes next.
        </p>
      </Card>
    </SupportGatePage>
  );
}
