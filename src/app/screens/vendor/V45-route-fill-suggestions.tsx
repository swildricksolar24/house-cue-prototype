import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { OptionCard } from '../../../components/OptionCard/OptionCard';
import { SkeletonCard } from '../../../components/SkeletonCard/SkeletonCard';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { TimelineStep } from '../../../components/TimelineStep/TimelineStep';
import { screenPath } from '../../prototype/journeys';
import { useNewUser, useNewUserState } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import type { ScreenProps } from '../registry';
import { ProAppMobilePage, ProAppWebPage, ProCard, useProFrom } from './_pro-signup';
import './V45-route-fill-suggestions.css';

type Suggestion = { id: string; title: string; label: string; fits: string };

/** Open requests near the gap, as drawn (names and distances); the times follow today's route (review change) */
const SUGGESTIONS: Suggestion[] = [
  { id: 'faucet', title: 'Faucet repair · 2.1 mi', label: 'faucet repair', fits: 'Fits 11:30 am–12:30 pm' },
  { id: 'disposal', title: 'Disposal replacement · 3.4 mi', label: 'disposal replacement', fits: 'Fits 11:15 am–12:45 pm' },
];

const GAP = '11 am–1 pm';

/**
 * V45 Route-fill suggestions — Figma W3 page, section 74:1448 (masters mobile 211:56287 / web 211:56288; J2 217:14660 /
 * 217:16646). P2, Wave 3, under Today as drawn (Today active): breadcrumb "Today / Route-fill suggestions" and the
 * phone's back arrow go to V08.
 * Web: "Route-fill suggestions · Open requests near today's jobs that fit the gaps", a Today card (timeline: job, the
 * open gap with "2 suggestions nearby", next job) and "Suggestions for <gap>" (pick one, Quote / Dismiss), then "Only
 * requests inside your area and hours are shown." Phone: "Fill your day", the gap card with the suggestions, "Quote
 * <suggestion>", and "Ignoring suggestions never affects your score."
 * Review change: Figma's day (9–11 am water heater install, Catalina Foothills; 1–3 pm open; 3:30 pm leak repair, Oro
 * Valley) is replaced by today's route on V08 (9:00 AM water heater repair, Phoenix; 1:30 PM estimate visit: repipe, Oro
 * Valley), so the gap is 11 am–1 pm near Phoenix and the "Fits" times move into it. Suggestion names and distances as
 * drawn.
 * The note's key states: Quote opens V10 Quote builder for the picked request (?request=route-faucet /
 * route-disposal, V10's quotes for these); Dismiss takes the picked suggestion off (no
 * score effect); with none left, the gap says so; outside area or hours: not shown (the web footnote); no gaps:
 * ?state=empty ("No gaps today", not drawn). Loading and error (not drawn) use the shared blocks.
 * The phone's suggestion rows are a radio group too, so "Quote faucet repair" follows the pick. Review changes: the phone
 * gets Dismiss under Quote (the note's key state; Figma draws it on web only), and web also shows the phone's "Ignoring
 * suggestions never affects your score."
 */
export default function RouteFillSuggestions(_: ScreenProps) {
  const { device, screenState, setScreenState } = usePrototype();
  const navigate = useNavigate();
  const from = useProFrom();
  const keep = from ? `?from=${from}` : '';
  const mobile = device === 'mobile';
  // Review change: the new pro has no jobs, so no gaps: an empty page ("No jobs to fill around yet", Back to today) in
  // place of the Pro Demo's day and its 11 am–1 pm gap suggestions
  const newPro = useNewUser() === 'pro';
  const state = useNewUserState(screenState, ['pro']) as string;

  const [dismissed, setDismissed] = useState<string[]>([]);
  const left = SUGGESTIONS.filter((s) => !dismissed.includes(s.id));
  const [picked, setPicked] = useState(SUGGESTIONS[0].id);
  const current = left.find((s) => s.id === picked) ?? left[0];

  const today = `${screenPath('V08', 'pro')}${keep}`;
  const quote = (s: Suggestion) => navigate(`${screenPath('V10', 'pro')}?${from ? `from=${from}&` : ''}request=route-${s.id}`);
  const dismiss = (s: Suggestion) => {
    const rest = left.filter((x) => x.id !== s.id);
    setDismissed((d) => [...d, s.id]);
    if (rest[0]) setPicked(rest[0].id);
  };

  const stateContent =
    state === 'empty' && newPro ? (
      <StateBlock
        title="No jobs to fill around yet"
        body="Once you’re live and have jobs booked, open requests that fit the gaps in your day show up here."
        actionLabel="Back to today"
        onAction={() => navigate(today)}
      />
    ) : state === 'empty' ? (
      <StateBlock
        title="No gaps today"
        body="Your day is full. Requests that fit a gap near your jobs show up here."
        actionLabel="Back to today"
        onAction={() => navigate(today)}
      />
    ) : state === 'error' ? (
      <StateBlock
        kind="error"
        title="Couldn’t load suggestions"
        body="Check your connection and try again. Nothing was lost."
        actionLabel="Try again"
        onAction={() => setScreenState('default')}
      />
    ) : state === 'loading' ? (
      <>
        <SkeletonCard label="Loading suggestions" />
        <SkeletonCard label="Loading suggestions" />
      </>
    ) : null;

  const options = (
    <div className="hc-v45-options" role="radiogroup" aria-label={`Suggestions for ${GAP}`}>
      {left.map((s) => (
        <OptionCard key={s.id} title={s.title} description={s.fits} selected={current?.id === s.id} onClick={() => setPicked(s.id)} />
      ))}
    </div>
  );
  const none = <p className="hc-medium hc-muted">No more suggestions for this gap. New ones show up when requests come in nearby.</p>;
  const note = <p className="hc-small hc-muted">Ignoring suggestions never affects your score.</p>;

  /* ---------------- Phone ---------------- */
  if (mobile) {
    return (
      <ProAppMobilePage
        active="today"
        appTitle="Fill your day"
        onBack={() => navigate(today)}
        bottom={
          !stateContent && current ? (
            <BottomActions primaryLabel={`Quote ${current.label}`} onPrimary={() => quote(current)} secondaryLabel="Dismiss" onSecondary={() => dismiss(current)} />
          ) : undefined
        }
      >
        <h1 className="hc-visually-hidden">Route-fill suggestions</h1>
        {stateContent ?? (
          <>
            <ProCard title={`Gap ${GAP} · near Phoenix`}>{left.length ? options : none}</ProCard>
            {note}
          </>
        )}
      </ProAppMobilePage>
    );
  }

  /* ---------------- Web ---------------- */
  return (
    <ProAppWebPage
      active="today"
      title="Route-fill suggestions"
      subtitle="Open requests near today’s jobs that fit the gaps"
      breadcrumb={<ConsoleBreadcrumb parent="Today" parentTo={today} current="Route-fill suggestions" />}
    >
      {stateContent ?? (
        <div className="hc-web__cols">
          <div className="hc-v45-web__col">
            <ProCard title="Today">
              <ol className="hc-v45-route">
                <TimelineStep state="done" title="9–11 am · Water heater repair" meta="Phoenix" />
                <TimelineStep
                  state="current"
                  title={`${GAP} · open`}
                  meta={left.length ? `${left.length} suggestion${left.length === 1 ? '' : 's'} nearby` : 'No suggestions left'}
                />
                <TimelineStep state="upcoming" title="1:30 pm · Estimate visit: repipe" meta="Oro Valley" />
              </ol>
            </ProCard>
          </div>
          <div className="hc-v45-web__col">
            <ProCard title={`Suggestions for ${GAP}`}>
              {left.length ? (
                <>
                  {options}
                  <div className="hc-pro-buttons">
                    <Button onClick={() => current && quote(current)}>Quote</Button>
                    <Button variant="secondary" onClick={() => current && dismiss(current)}>
                      Dismiss
                    </Button>
                  </div>
                </>
              ) : (
                none
              )}
            </ProCard>
            <p className="hc-small hc-muted">Only requests inside your area and hours are shown.</p>
            {note}
          </div>
        </div>
      )}
    </ProAppWebPage>
  );
}
