import { useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Checkbox } from '../../../components/Checkbox/Checkbox';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { TimelineStep, type TimelineStepState } from '../../../components/TimelineStep/TimelineStep';
import { useDemoActions, VERIFY_CODE } from '../../prototype/DemoTools';
import { useFlow } from '../../prototype/flow';
import type { ScreenProps } from '../registry';
import { AdminGatePage } from './_admin';
import './AD29-first-super-admin-bootstrap.css';

const OWNER = 'owner@housecue.example';
const SETUP_KEY = 'HCUE 7Q4M 2KXA 9PLD';
const BACKUP_CODES = ['4F7K-29QD', '8M3T-61XA', 'Q2ZP-74HC', 'R9VN-05LE', 'T6WB-38JY', 'X1CS-92GU', 'D5HM-47RF', 'K8PA-13NW'];

type Stage = 'sign-in' | 'two-factor' | 'backup';

/**
 * AD29 First super-admin bootstrap — Figma web 215:9 (J4 Admin, AW1). The one-time page engineering sends the owner
 * to set up the first super-admin: no nav, a 640px column, a card with the four setup steps (Confirm the owner email
 * done; Sign in with company SSO current; Enrol two-factor; Connect providers) and "Continue with company sign-in
 * (SSO)". Finished, "Connect providers" opens Provider connections (AD30, the next step).
 * Review change: the steps happen on this page, one after another, under the same steps list (Figma draws only the
 * first state, with SSO and the later steps upcoming): sign in, then two-factor on its own screen, then the backup
 * codes. The steps list moves on as each is done.
 * Review change: sign in with the company account (SSO) or with a username or email and password (Figma: SSO only),
 * as on Staff sign-in (SS01). Blank to start; Admin Demo on the helper menu fills both.
 * Review change: the SSO step's line reads "Company account, or your username or email" (Figma: "Opens SS01", a screen
 * code), then "Signed in as …" once done.
 * Review change: Enrol two-factor shows the setup key to add to an authenticator app and the 6-digit code (blank; "Fill
 * in 6-digit code" on the helper menu fills it); Verify checks it. Then the eight backup codes, with "I've saved these
 * backup codes" to tick before "Connect providers" (Figma has no frames for these).
 * Review change: a hairline between the steps list and the sign-in, so the list reads as progress, not as choices.
 * Review change: a muted line under the SSO button says which account it uses, as on Staff sign-in. The button is
 * the same size and font as Sign in.
 */
export default function FirstSuperAdminBootstrap(_: ScreenProps) {
  const flow = useFlow();
  const [stage, setStage] = useState<Stage>('sign-in');
  const [who, setWho] = useState<string | null>(null);
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const [userError, setUserError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useDemoActions(
    stage === 'sign-in'
      ? [
          {
            label: 'Admin Demo',
            onClick: () => {
              setUser(OWNER);
              setPassword('owner-setup-1');
              setUserError(null);
            },
          },
        ]
      : stage === 'two-factor'
        ? [
            {
              label: VERIFY_CODE,
              onClick: () => {
                setCode('246810');
                setCodeError(null);
              },
            },
          ]
        : [],
  );

  const signedIn = (as: string) => {
    setWho(as);
    setStage('two-factor');
  };
  const signInWithPassword = () => {
    const u = user.trim();
    if (u.includes('@') && !/^\S+@\S+\.\S+$/.test(u)) return setUserError(`Enter a username or a full email, like ${OWNER}`);
    setUserError(null);
    signedIn(`Signed in as ${u}`);
  };
  const verify = () => {
    if (code.length !== 6) return setCodeError('Enter all 6 digits from your authenticator app');
    setCodeError(null);
    setStage('backup');
  };

  const order: Stage[] = ['sign-in', 'two-factor', 'backup'];
  const at = order.indexOf(stage);
  const state = (i: number): TimelineStepState => (i < at ? 'done' : i === at ? 'current' : 'upcoming');

  return (
    <AdminGatePage title="Set up the first super-admin" subtitle={`One-time link issued by engineering to ${OWNER} · expires after one use`}>
      <Card className="hc-ad29-card" gap={4}>
        <ol className="hc-ad29-steps">
          <TimelineStep state="done" title="Confirm the owner email" meta={OWNER} />
          <TimelineStep
            state={state(0)}
            title="Sign in with company SSO"
            meta={who ?? 'Company account, or your username or email'}
          />
          <TimelineStep
            state={at === 2 ? 'done' : state(1)}
            title="Enrol two-factor"
            meta={at === 2 ? 'Authenticator app added · save your backup codes' : 'Authenticator app + backup codes'}
          />
          <TimelineStep state={at === 2 ? 'current' : 'upcoming'} title="Connect providers" meta="Payments, background checks, communications" />
        </ol>

        <hr className="hc-ad29-rule" />

        {stage === 'sign-in' && (
          <>
            <div className="hc-support-gate__sso">
              <Button className="hc-ad29-start" onClick={() => signedIn('Signed in with your company account')}>
                Continue with company sign-in (SSO)
              </Button>
              <p className="hc-small hc-muted">Use the HouseCue work account you use for email and calendar.</p>
            </div>
            <p className="hc-ad29-or hc-small hc-muted">or</p>
            <form
              className="hc-ad29-form"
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
              <Button type="submit" variant="secondary" className="hc-ad29-start" disabled={!user.trim() || !password}>
                Sign in
              </Button>
            </form>
          </>
        )}

        {stage === 'two-factor' && (
          <form
            className="hc-ad29-form"
            onSubmit={(e) => {
              e.preventDefault();
              verify();
            }}
          >
            <h2 className="hc-large-bold">Enrol two-factor</h2>
            <p className="hc-medium hc-muted">Add HouseCue to your authenticator app with this setup key, then enter the code it shows.</p>
            <p className="hc-ad29-key hc-medium-semibold" aria-label="Setup key">
              {SETUP_KEY}
            </p>
            <Input
              label="6-digit code"
              type="code"
              placeholder="••••••"
              value={code}
              onValueChange={(v) => {
                setCode(v.replace(/\D/g, '').slice(0, 6));
                setCodeError(null);
              }}
              helper="Enter the 6-digit code from your authenticator app"
              error={codeError ?? undefined}
              className="hc-ad29-code"
            />
            <Button type="submit" className="hc-ad29-start" disabled={!code}>
              Verify
            </Button>
          </form>
        )}

        {stage === 'backup' && (
          <div className="hc-ad29-form">
            <p className="hc-ad29-done hc-medium" role="status">
              <Icon name="check" size={20} />
              Two-factor is on
            </p>
            <h2 className="hc-large-bold">Save your backup codes</h2>
            <p className="hc-medium hc-muted">Each code works once if you lose your device. Keep them somewhere safe, away from your phone.</p>
            <ul className="hc-ad29-codes" aria-label="Backup codes">
              {BACKUP_CODES.map((c) => (
                <li key={c} className="hc-medium-semibold">
                  {c}
                </li>
              ))}
            </ul>
            <Checkbox label="I've saved these backup codes" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
            <Button className="hc-ad29-start" disabled={!saved} onClick={flow.goNext}>
              Connect providers
            </Button>
          </div>
        )}

        <p className="hc-small hc-muted">This link works once. Ask engineering for a new one if it has expired.</p>
      </Card>
    </AdminGatePage>
  );
}
