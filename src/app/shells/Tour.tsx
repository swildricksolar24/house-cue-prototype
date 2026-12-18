import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Icon } from '../../components/Icon/Icon';
import { useOptionalFlow } from '../prototype/flow';
import { endTour, markTourDone, setTourStep } from '../prototype/helpData';
import type { Tour as TourDef, TourStep } from './tours';
import './Tour.css';

/**
 * Review change: a page tour (Help menu → Tour This Page, or Take a Tour). The page dims except for one part of it, with
 * a card beside that part: "2 of 5", a title, a sentence or two, dots for the steps, then Back and Next (Done on the
 * last). The page scrolls to each part. → / ← move, Esc or × ends it, Tab stays in the card, and focus goes back to the
 * Help button at the end. Steps whose part isn't on the page are left out (tours.ts), so it waits for the page to
 * finish loading before it starts. The page can't be clicked while the tour is open; leaving the page ends it.
 */

const visible = (el: Element) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';

/** The part of the page a step points at (tours.ts: selectors or "heading:<text>", separated by "|") */
export function findTarget(spec?: string): HTMLElement | null {
  if (!spec) return null;
  for (const raw of spec.split('|')) {
    const s = raw.trim();
    let el: HTMLElement | null = null;
    if (s.startsWith('heading:')) {
      const text = s.slice('heading:'.length);
      const h = [...document.querySelectorAll<HTMLElement>('h1, h2, h3')].find((x) => x.textContent?.trim() === text && visible(x));
      el = h ? (h.closest<HTMLElement>('section, .hc-card, .hc-pro-card') ?? h) : null;
    } else {
      el = [...document.querySelectorAll<HTMLElement>(s)].find((x) => visible(x) && !x.closest('.hc-tour')) ?? null;
    }
    if (el) return el;
  }
  return null;
}

type Box = { left: number; top: number; width: number; height: number };
const PAD = 6;
const GAP = 12;
const EDGE = 16;

export function TourOverlay({ tour, step }: { tour: TourDef; step: number }) {
  const { pathname } = useLocation();
  // The page on screen (the address changes first; the old page stays up while the new one loads)
  // (set once it's on screen: a page still loading renders without showing)
  const code = useRef<string | undefined>(undefined);
  const flowCode = useOptionalFlow()?.step.code;
  useLayoutEffect(() => {
    code.current = flowCode;
  }, [flowCode]);
  const root = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLSpanElement>(null);
  // The steps that fit this page, once it has loaded
  const [steps, setSteps] = useState<TourStep[] | null>(null);
  const startPath = useRef(pathname);
  const [spot, setSpot] = useState<Box | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number; width: number } | null>(null);

  // Wait for the page: the tour's own page on screen, no loading skeleton, and the first step's part on it (or 5 seconds)
  useEffect(() => {
    let tries = 0;
    const id = window.setInterval(() => {
      tries++;
      if (code.current !== tour.code && tries <= 50) return;
      const loading = !!document.querySelector('.hc-page-skeleton');
      // The first step's part, not the menu or Help button that every page has
      const first = tour.steps.find((s) => s.target);
      const found = !first || !!findTarget(first.target);
      if ((!loading && found) || tries > 50) {
        window.clearInterval(id);
        const fit = tour.steps.filter((s) => !s.target || findTarget(s.target));
        startPath.current = window.location.pathname;
        if (fit.length) setSteps(fit);
        else endTour();
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [tour]);

  // Leaving the page ends the tour
  useEffect(() => {
    if (steps && pathname !== startPath.current) endTour();
  }, [pathname, steps]);

  const current = steps?.[Math.min(step, steps.length - 1)];
  const last = !!steps && step >= steps.length - 1;

  // Bring the step's part into view, then follow it (scrolling, resizing, the page changing) every frame
  useLayoutEffect(() => {
    if (!current) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // A part taller than most of the window scrolls to its top, so its heading shows
    const target = findTarget(current.target);
    const tall = !!target && target.getBoundingClientRect().height > window.innerHeight * 0.6;
    // The menus (side menu, tab bar) and pinned headers stay put; they're on screen already
    const inMenu = !!target?.closest('nav, header, .hc-web-shell__navcol, .hc-tab-bar, .hc-side-nav, .hc-home-header, .hc-app-bar');
    target?.scrollIntoView({ block: inMenu ? 'nearest' : tall ? 'start' : 'center', inline: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    let frame = 0;
    const measure = () => {
      const host = root.current?.getBoundingClientRect();
      const el = findTarget(current.target);
      const c = card.current;
      if (host && c) {
        const r = el?.getBoundingClientRect();
        const box = r ? { left: r.left - host.left - PAD, top: r.top - host.top - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 } : null;
        const width = Math.min(340, host.width - EDGE * 2);
        const h = c.offsetHeight;
        let left: number;
        let top: number;
        if (!box) {
          left = (host.width - width) / 2;
          top = (host.height - h) / 2;
        } else {
          left = Math.min(Math.max(box.left, EDGE), host.width - width - EDGE);
          if (box.top + box.height + GAP + h <= host.height - EDGE) top = box.top + box.height + GAP;
          else if (box.top - GAP - h >= EDGE) top = box.top - GAP - h;
          else if (box.left + box.width + GAP + width <= host.width - EDGE) {
            left = box.left + box.width + GAP;
            top = Math.min(Math.max(box.top, EDGE), host.height - h - EDGE);
          } else top = host.height - h - EDGE;
        }
        setSpot((s) => (same(s, box) ? s : box));
        setPos((p) => (p && p.left === left && p.top === top && p.width === width ? p : { left, top, width }));
      }
      frame = requestAnimationFrame(measure);
    };
    frame = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(frame);
  }, [current]);

  // Focus moves to Next (Done) on each step, once the card is placed (a hidden card can't take focus), so it's read out
  // and Enter goes on
  const placed = !!pos;
  useEffect(() => {
    if (current && placed) next.current?.querySelector<HTMLElement>('.hc-button')?.focus({ preventScroll: true });
  }, [current, placed]);

  const close = () => {
    endTour();
    document.querySelector<HTMLElement>('[data-help-trigger]')?.focus({ preventScroll: true });
  };
  const finish = () => {
    markTourDone(tour.id);
    close();
  };
  const go = (n: number) => {
    if (!steps) return;
    if (n >= steps.length) finish();
    else if (n >= 0) setTourStep(n);
  };

  // → ← and Esc wherever focus is
  const keys = useRef<(e: KeyboardEvent) => void>(() => undefined);
  keys.current = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') go(step + 1);
    else if (e.key === 'ArrowLeft') go(step - 1);
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Tab') {
      // Tab stays in the card
      const items = [...(card.current?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? [])];
      const i = items.indexOf(document.activeElement as HTMLElement);
      const to = e.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : i === items.length - 1 ? 0 : i + 1;
      items[to]?.focus();
    } else return;
    e.preventDefault();
  };

  return (
    <div ref={root} className="hc-tour" onKeyDown={onKeyDown}>
      {/* Clicks on the page do nothing while the tour is open */}
      <div className={spot ? 'hc-tour__block' : 'hc-tour__block hc-tour__block--dim'} aria-hidden />
      {spot && <div className="hc-tour__spot" style={spot} aria-hidden />}
      {current && steps && (
        <div
          ref={card}
          className="hc-tour__card"
          role="dialog"
          aria-modal="true"
          aria-labelledby="hc-tour-title"
          aria-describedby="hc-tour-text"
          style={pos ?? { visibility: 'hidden' }}
        >
          <div className="hc-tour__top">
            <span className="hc-small hc-muted">
              {tour.name} tour · {step + 1} of {steps.length}
            </span>
            <button type="button" className="hc-tour__close" onClick={close} aria-label="End tour">
              <Icon name="close" size={20} />
            </button>
          </div>
          <h2 id="hc-tour-title" className="hc-large-bold">
            {current.title}
          </h2>
          <p id="hc-tour-text" className="hc-medium">
            {current.text}
          </p>
          <div className="hc-tour__foot">
            <span className="hc-tour__dots" aria-hidden>
              {steps.map((s, i) => (
                <span key={s.title} className={i === step ? 'is-on' : undefined} />
              ))}
            </span>
            {step > 0 && (
              <Button variant="tertiary" size="small" onClick={() => go(step - 1)}>
                Back
              </Button>
            )}
            <span ref={next}>
              <Button size="small" onClick={() => go(step + 1)}>
                {last ? 'Done' : 'Next'}
              </Button>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

const same = (a: Box | null, b: Box | null) =>
  a === b || (!!a && !!b && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height);
