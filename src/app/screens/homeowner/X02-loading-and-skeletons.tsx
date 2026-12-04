import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Button } from '../../../components/Button/Button';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { useDemoActions } from '../../prototype/DemoTools';
import { useFlow } from '../../prototype/flow';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import './X02-loading-and-skeletons.css';

/**
 * X02 Loading and skeletons — Figma mobile 210:3877, web 210:3878 (drawn on C08 Home).
 * Real timings: nothing for the first 300 ms, then skeletons that mirror Home; after 10 s "Still loading…" with Retry
 * (Retry restarts the clock; the button is busy = disabled + spinner meanwhile). Pull down on mobile also restarts.
 * No full-page spinner; the shimmer stops with Reduce Motion (HC/Skeleton Card); screen readers hear "Loading home".
 * A failed load goes to X03 (demo card: "Loading fails").
 */

const SKELETON_AFTER = 300;
const SLOW_AFTER = 10_000;
const RETRY_BUSY = 800;
const PULL_TRIGGER = 64;

type Phase = 'wait' | 'skeleton' | 'slow';

export default function LoadingAndSkeletons(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const [phase, setPhase] = useState<Phase>('wait');
  const [run, setRun] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const [pull, setPull] = useState(0);
  const pullStart = useRef<number | null>(null);

  // Each run: blank → skeleton at 300 ms → Still loading at 10 s
  useEffect(() => {
    setPhase('wait');
    const a = window.setTimeout(() => setPhase('skeleton'), SKELETON_AFTER);
    const b = window.setTimeout(() => setPhase('slow'), SLOW_AFTER);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [run]);

  const restart = useCallback(() => setRun((r) => r + 1), []);

  // Retry: busy (disabled + spinner) for a moment, then the load starts over
  useEffect(() => {
    if (!retrying) return;
    const t = window.setTimeout(() => {
      setRetrying(false);
      restart();
    }, RETRY_BUSY);
    return () => window.clearTimeout(t);
  }, [retrying, restart]);

  useDemoActions([
    { label: 'Restart loading', onClick: restart },
    { label: 'Skip to Still loading', onClick: () => setPhase('slow') },
    { label: 'Loading fails (X03)', onClick: () => flow.goNext() },
  ]);

  // Pull to refresh (mobile): drag down from the top of the list; past 64px it restarts the load
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return; // Retry keeps its own click
    const body = e.currentTarget.closest('main');
    if (body && body.scrollTop > 0) return;
    pullStart.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (pullStart.current == null) return;
    setPull(Math.max(0, Math.min(96, e.clientY - pullStart.current)));
  };
  const onPointerUp = () => {
    if (pullStart.current == null) return;
    pullStart.current = null;
    if (pull >= PULL_TRIGGER) restart();
    setPull(0);
  };

  const showSkeleton = phase !== 'wait';
  const cards = device === 'mobile' ? 5 : 4;

  const stillLoading = phase === 'slow' && (
    <div className="hc-x02-slow">
      {/* Read out by the live region below, so not twice */}
      <p className="hc-small hc-muted" aria-hidden>
        Still loading… Check your connection or try again.
      </p>
      <Button variant="secondary" size="small" loading={retrying} disabled={retrying} onClick={() => setRetrying(true)}>
        Retry
      </Button>
    </div>
  );

  const skeletonCards = (key: string) =>
    Array.from({ length: cards }, (_, i) => <SkeletonCard key={`${key}-${i}`} label="Loading home" className="hc-x02-card" />);

  // One live region speaks "Loading home"; the shapes themselves are hidden from screen readers
  const announcer = (
    <p className="hc-x02-sr" role="status" aria-live="polite">
      {showSkeleton ? 'Loading home' : ''}
      {phase === 'slow' ? '. Still loading. Check your connection or try again.' : ''}
    </p>
  );

  if (device === 'mobile') {
    return (
      <MobileShell header="home" tab="home">
        <div
          className="hc-x02-pull"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          style={{ transform: pull ? `translateY(${pull / 2}px)` : undefined }}
        >
          {pull > 0 && (
            <p className="hc-x02-pull__hint hc-small hc-muted" aria-hidden>
              {pull >= PULL_TRIGGER ? 'Release to refresh' : 'Pull to refresh'}
            </p>
          )}
          {announcer}
          {showSkeleton && (
            <div className="hc-x02-stack" aria-hidden key={run}>
              <span className="hc-x02-line hc-x02-line--title" />
              <span className="hc-x02-line hc-x02-line--sub" />
              <div className="hc-x02-cards">{skeletonCards('m')}</div>
            </div>
          )}
          {stillLoading}
        </div>
      </MobileShell>
    );
  }

  return (
    <WebShell nav="home">
      <div className="hc-x02-web">
        {/* Page name for the breadcrumb and screen readers; the skeleton line stands in for the visible title */}
        <h1 className="hc-x02-sr">Loading and skeletons</h1>
        {announcer}
        {showSkeleton && (
          <div className="hc-x02-web__body" aria-hidden key={run}>
            <span className="hc-x02-line hc-x02-line--web-title" />
            <div className="hc-x02-cols">
              <div className="hc-x02-cards">{skeletonCards('a')}</div>
              <div className="hc-x02-cards">{skeletonCards('b')}</div>
            </div>
          </div>
        )}
        {stillLoading}
      </div>
    </WebShell>
  );
}
