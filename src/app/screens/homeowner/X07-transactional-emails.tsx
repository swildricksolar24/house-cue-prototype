import { Button } from '../../../components/Button/Button';
import { Logo } from '../../../components/Logo/Logo';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { getNewHome, NEW_HOME_ADDRESS, newHomeowner, useNewUser } from '../../prototype/newUser';
import { MobileShell } from '../../shells/MobileShell';
import type { ScreenProps } from '../registry';
import condenserPhoto from './assets/work-condenser.jpg';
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
  // Review change: the new homeowner's email greets them by name and has their own home's address (was "Hi Alex" and
  // 2218 W Palm Ln, Phoenix, AZ for everyone)
  const fresh = useNewUser() === 'homeowner';
  const newHome = getNewHome();
  const firstName = fresh ? newHomeowner().firstName : 'Alex';
  const where = fresh
    ? newHome
      ? `${newHome.address}, ${newHome.city}, AZ`
      : NEW_HOME_ADDRESS.replace(/ \d{5}$/, '')
    : '2218 W Palm Ln, Phoenix, AZ';

  // Review change: a plain email as a mail app shows it: subject, sender and date on top, then a simple letter
  // (greeting, a short list of the details, one button, sign-off) and a small footer. Was an app-style card with a
  // big heading, detail rows and a full-width button.
  const email = (
    <article className="hc-x07-mail" aria-label="Email preview: You’re booked">
      <header className="hc-x07-mail__head">
        {/* h2, not h1: this is the email’s own subject, so it keeps sentence case (page h1s are Title Case) */}
        <h2 className="hc-large-bold">You’re booked</h2>
        <div className="hc-x07-mail__from">
          <Logo type="symbol" height={36} />
          <p className="hc-x07-mail__sender">
            <span className="hc-medium-semibold">HouseCue</span>{' '}
            <span className="hc-small hc-muted">&lt;bookings@housecue.ai&gt;</span>
            <span className="hc-small hc-muted hc-x07-mail__to">to me</span>
          </p>
          <p className="hc-small hc-muted hc-x07-mail__date">Nov 18, 9:12 AM</p>
        </div>
      </header>
      <div className="hc-x07-mail__body hc-medium">
        {/* Review change: the email's header photo, an AC condenser for the AC job */}
        <img
          className="hc-x07-mail__photo"
          src={condenserPhoto}
          alt="An air conditioner’s outdoor unit beside a house in the sun"
          height={mobile ? 150 : 200}
        />
        <p>Hi {firstName},</p>
        <p>Zephyrline HVAC is coming to fix “AC not cooling”.</p>
        <ul className="hc-x07-mail__details">
          <li>
            <strong>When:</strong> Thu, Nov 20 · 8–10 AM
          </li>
          <li>
            <strong>Where:</strong> {where}
          </li>
          <li>
            <strong>Price:</strong> $189.00, held until you approve the work
          </li>
        </ul>
        <p>
          We hold your payment and release it to the pro after you sign off. If something’s wrong, report it from the project
          page.
        </p>
        <div>
          <Button size="small" onClick={() => flow.go('C18')}>
            View project
          </Button>
        </div>
        <p>
          Thanks,
          <br />
          The HouseCue team
        </p>
      </div>
      <footer className="hc-small hc-muted hc-x07-footer">
        HouseCue · Phoenix, AZ ·{' '}
        <button type="button" className="hc-x07-footer-link" onClick={() => flow.go('C33')}>
          Email preferences
        </button>{' '}
        ·{' '}
        <button type="button" className="hc-x07-footer-link" onClick={() => flow.go('X08')}>
          Privacy
        </button>
      </footer>
    </article>
  );

  if (mobile) {
    return (
      <MobileShell
        background="card"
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
