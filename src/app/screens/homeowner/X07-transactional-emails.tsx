import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Logo } from '../../../components/Logo/Logo';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import type { ScreenProps } from '../registry';
import './X07-transactional-emails.css';

/**
 * X07 Transactional emails — Figma mobile 210:3887, web 210:3888: the "Booking confirmed" email as the homeowner's
 * mail app shows it (one column, live text, token colours so it holds up in dark mode). No booking fee: homeowners
 * never see it.
 *
 * The email's links open the app: View job → job tracker (C18), Email preferences → notification settings (C33,
 * marketing email only), Privacy → legal pages (X08).
 */
export default function TransactionalEmails(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const mobile = device === 'mobile';

  const email = (
    <>
      <article className="hc-x07-email" aria-label="Email preview: You’re booked">
        <Logo />
        {/* h2, not h1: this is the email’s own heading, so it keeps sentence case (page h1s are Title Case) */}
        <h2 className="hc-h3">You’re booked</h2>
        <p className="hc-medium">Hi Alex, Zephyrline HVAC is coming to fix “AC not cooling”.</p>
        <div>
          <DetailRow label="When" value="Thu, Nov 20 · 8–10 AM" />
          <DetailRow label="Where" value="2218 W Palm Ln, Phoenix, AZ" />
          <DetailRow label="Price" value="$189.00, held until you approve the work" />
        </div>
        <p className="hc-small hc-muted">
          We hold your payment and release it to the pro after you sign off. If something’s wrong, report it from the job
          page.
        </p>
        <Button fullWidth onClick={() => flow.go('C18')}>
          View job
        </Button>
      </article>
      <p className="hc-small hc-muted hc-x07-footer">
        HouseCue · Phoenix, AZ ·{' '}
        <button type="button" className="hc-x07-footer-link" onClick={() => flow.go('C33')}>
          Email preferences
        </button>{' '}
        ·{' '}
        <button type="button" className="hc-x07-footer-link" onClick={() => flow.go('X08')}>
          Privacy
        </button>
      </p>
    </>
  );

  if (mobile) {
    return (
      <MobileShell
        background="page"
        padding="none"
        bottom={
          <div className="hc-x07-home-indicator" aria-hidden>
            <span />
          </div>
        }
      >
        <div className="hc-x07-mobile">{email}</div>
      </MobileShell>
    );
  }

  return (
    <div className="hc-x07-web">
      <div className="hc-x07-web__column">{email}</div>
    </div>
  );
}
