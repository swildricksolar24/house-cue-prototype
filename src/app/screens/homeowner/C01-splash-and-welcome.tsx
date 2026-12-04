import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { Logo } from '../../../components/Logo/Logo';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { TextLink, WebCard } from './_onboarding';
import './C01-splash-and-welcome.css';

/**
 * The three value panels. Panel 1 is the mobile frame's copy (Figma 210:3857); panels 2 and 3 are not drawn on mobile,
 * so they use the web frame's column copy (Figma 210:3858). On web all three show side by side, with the web copy.
 */
const PANELS = [
  {
    image: 'Illustration: desert-style home with AC, water heater and pool highlighted (panel 1 of 3)',
    title: 'Your home, handled',
    body: 'One record of your home’s systems, documents, invoices and history, so nothing gets lost.',
    webImage: 'Panel 1: Know your home',
    webTitle: 'Know your home',
    webBody: 'Systems, documents, invoices and history in one place.',
  },
  {
    image: 'Panel 2: Never miss upkeep',
    title: 'Never miss upkeep',
    body: 'A maintenance plan for your climate and your systems.',
    webImage: 'Panel 2: Never miss upkeep',
    webTitle: 'Never miss upkeep',
    webBody: 'A maintenance plan for your climate and your systems.',
  },
  {
    image: 'Panel 3: Pros, booked for you',
    title: 'Pros, booked for you',
    body: 'Quotes compared and jobs booked, with your approval.',
    webImage: 'Panel 3: Pros, booked for you',
    webTitle: 'Pros, booked for you',
    webBody: 'Quotes compared and jobs booked, with your approval.',
  },
];

/** How far (px) a drag has to travel before it counts as a swipe */
const SWIPE_THRESHOLD = 40;

/**
 * Mobile carousel: one panel at a time. Swipe (touch or mouse drag), the dots, or the arrow / Home / End keys move
 * between panels. No auto-advance (open question in Figma; decided: swipe + dots).
 */
function Panels() {
  const [index, setIndex] = useState(0);
  const [drag, setDrag] = useState(0);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const last = PANELS.length - 1;
  const goTo = (i: number) => setIndex(Math.max(0, Math.min(last, i)));

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!start.current || start.current.id !== e.pointerId) return;
    let dx = e.clientX - start.current.x;
    // Resist past the first and last panel
    if ((index === 0 && dx > 0) || (index === last && dx < 0)) dx /= 3;
    setDrag(dx);
  };
  const endDrag = () => {
    if (!start.current) return;
    if (drag <= -SWIPE_THRESHOLD) goTo(index + 1);
    else if (drag >= SWIPE_THRESHOLD) goTo(index - 1);
    start.current = null;
    setDrag(0);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    goTo(next);
  };

  return (
    <div className="hc-c01-carousel" role="region" aria-roledescription="carousel" aria-label="What HouseCue does">
      <div
        className="hc-c01-carousel__viewport"
        tabIndex={0}
        aria-label="Use the arrow keys or swipe to see the next panel"
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div
          className={`hc-c01-carousel__track${drag !== 0 ? ' is-dragging' : ''}`}
          style={{ transform: `translateX(calc(${-index * 100}% + ${drag}px))` }}
        >
          {PANELS.map((p, i) => (
            <div
              key={p.title}
              id={`hc-c01-panel-${i}`}
              className="hc-c01-panel"
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${PANELS.length}`}
              aria-hidden={i !== index}
            >
              <ImagePlaceholder label={p.image} height={300} />
              <h1 className="hc-h3">{p.title}</h1>
              <p className="hc-medium hc-muted">{p.body}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="hc-c01-dots" role="tablist" aria-label="Panels">
        {PANELS.map((p, i) => (
          <button
            key={p.title}
            type="button"
            role="tab"
            className={`hc-c01-dot${i === index ? ' is-active' : ''}`}
            aria-selected={i === index}
            aria-controls={`hc-c01-panel-${i}`}
            aria-label={`Panel ${i + 1}: ${p.title}`}
            onClick={() => goTo(i)}
          >
            <span aria-hidden />
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * C01 Splash and welcome — Figma mobile 210:3857, web 210:3858 (J1 instances 215:11456 / 215:13874).
 * First-run welcome: three value panels, then Get started (→ C02 sign up) or I have an account (→ C02 sign in).
 * Mobile shows one panel at a time (swipe, dots, arrow keys); web shows the three panels side by side in one card.
 */
export default function SplashAndWelcome(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const signIn = () => flow.go('C02', '?state=signin');

  if (device === 'mobile') {
    return (
      <MobileShell
        className="hc-c01-mobile"
        bottom={<BottomActions primaryLabel="Get started" onPrimary={flow.goNext} secondaryLabel="I have an account" onSecondary={signIn} />}
      >
        <Logo />
        <Panels />
      </MobileShell>
    );
  }

  return (
    <WebShell layout="onboarding" className="hc-onb-web hc-c01-web">
      <WebCard width={1040} className="hc-c01-card">
        <h1 className="hc-h2 hc-c01-center">Your home, handled</h1>
        <p className="hc-large hc-muted hc-c01-center">
          One record for your home, a plan for its upkeep, and an agent that gets pros booked, always with your OK.
        </p>
        <div className="hc-c01-cols">
          {PANELS.map((p) => (
            <section key={p.webTitle} className="hc-c01-col">
              <ImagePlaceholder label={p.webImage} height={180} />
              <h2 className="hc-large-bold">{p.webTitle}</h2>
              <p className="hc-medium hc-muted">{p.webBody}</p>
            </section>
          ))}
        </div>
        <div className="hc-onb-actions hc-c01-actions">
          <Button fullWidth onClick={flow.goNext}>
            Get started
          </Button>
          <TextLink onClick={signIn} underline={false}>
            I have an account
          </TextLink>
        </div>
      </WebCard>
    </WebShell>
  );
}
