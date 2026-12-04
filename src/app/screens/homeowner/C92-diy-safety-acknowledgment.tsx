import { useSearchParams } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { planTaskDetails } from '../../data/sample';
import { useDemoActions } from '../../prototype/DemoTools';
import { useFlow } from '../../prototype/flow';
import { screenPath } from '../../prototype/journeys';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { taskOrigin } from './_finding-pros';
import './C92-diy-safety-acknowledgment.css';

/**
 * C92 DIY safety acknowledgment — Figma page "Cross-role · Agent decisions (B17)": mobile 469:1114, web 469:1214,
 * Español mobile 469:1148, Hard stop mobile 469:1182 (Español and Hard stop have no web frames; web reuses the card).
 * J1 Home record & maintenance, last step.
 *
 * A safety gate before DIY coaching. Middle band ("Check before you start"): the risk is named, "Get a pro instead" is a
 * secondary button the same size as "I understand, coach me". Hard stop (?state=hardstop, "Pro needed"): nothing
 * unlocks coaching, the way out is a pro. The homeowner never sees band names.
 *
 * Opened from:
 * - C12 Task detail: ?task=<id> plus the task's own origin params (taskOrigin: &from=home, &item=…); back → C12
 * - C09 chat: ?via=chat (or no params: the Figma sample, opened from the agent); back → C09
 * - C26 DIY coach: ?task=<id>&via=coach; back → C26
 * Language: ?lang=es shows the Español frame's copy (also the demo card's Español / English shortcut).
 */

type Lang = 'en' | 'es';
type Via = 'task' | 'chat' | 'coach';

/** Fixed copy, English (Figma) and Español (Figma 469:1148; the hard-stop Spanish has no frame and is ours) */
const COPY = {
  en: {
    title: 'Before you start',
    band: 'Check before you start',
    risk: 'The risk',
    proCan: 'A pro can do this for you. If you go ahead, we’ll coach you step by step and stop if anything looks unsafe.',
    record: 'We keep a record of this tap: time, home, person, task, band, wording version (v0) and language.',
    continue: 'I understand, coach me',
    getPro: 'Get a pro instead',
    stopTitle: 'This one’s for a pro',
    stopBand: 'Pro needed',
    why: 'Why we won’t coach this',
    unlock: 'Nothing on this screen unlocks DIY coaching for it.',
    explainElectrician: 'We can explain what the electrician will do and get you quotes.',
    explainPro: 'We can explain what the pro will do and get you quotes.',
    quotes: 'Get quotes from pros',
    back: { chat: 'Back to chat', task: 'Back to task', coach: 'Back to the coach' },
    pending: '[Attorney copy pending]',
  },
  es: {
    title: 'Antes de empezar',
    band: 'Revise antes de empezar',
    risk: 'El riesgo',
    proCan: 'Un profesional puede hacerlo por usted. Si sigue, le guiaremos paso a paso y pararemos si algo se ve fuera de lo seguro.',
    record: 'Guardamos este toque con la hora, la casa, la persona, la tarea, la banda, la versión del texto (v0) y el idioma.',
    continue: 'Entiendo, guíeme',
    getPro: 'Prefiero un profesional',
    stopTitle: 'Esto es para un profesional',
    stopBand: 'Se necesita un profesional',
    why: 'Por qué no le guiamos en esto',
    unlock: 'Nada en esta pantalla activa la guía para hacerlo usted mismo.',
    explainElectrician: 'Podemos explicarle lo que hará el electricista y conseguirle cotizaciones.',
    explainPro: 'Podemos explicarle lo que hará el profesional y conseguirle cotizaciones.',
    quotes: 'Pedir cotizaciones',
    back: { chat: 'Volver al chat', task: 'Volver a la tarea', coach: 'Volver a la guía' },
    pending: '[Texto del abogado pendiente]',
  },
};

/** The Figma samples (no ?task): a middle-band switch swap and a hard-stop new circuit */
const SAMPLE = {
  en: {
    middle: {
      task: 'Swap a light switch',
      risk: 'Live 120 V wires. Turn off the breaker and test with a non-contact tester before you touch any wire.',
    },
    stop: {
      task: 'Add a new circuit',
      risk: 'Panel, circuit and new-wiring work needs a licensed electrician and often a permit.',
    },
  },
  es: {
    middle: {
      task: 'Cambiar un interruptor de luz',
      risk: 'Cables con corriente de 120 V. Apague el breaker y compruebe con un detector sin contacto antes de tocar los cables.',
    },
    stop: {
      task: 'Agregar un circuito nuevo',
      risk: 'El trabajo en el panel, los circuitos y el cableado nuevo necesita un electricista con licencia y, a menudo, un permiso.',
    },
  },
};

/** Spanish for Plan tasks that open this gate (others keep their English title and safety note) */
const TASK_ES: Record<string, { title: string; safety: string }> = {
  gfci: {
    title: 'Probar los enchufes GFCI',
    safety: 'No abra las tapas de los enchufes ni los cambie usted mismo. Un GFCI que falla es trabajo para un electricista con licencia.',
  },
};

export default function DiySafetyAcknowledgment(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const [params, setParams] = useSearchParams();

  const lang: Lang = params.get('lang') === 'es' ? 'es' : 'en';
  const hardStop = params.get('state') === 'hardstop';
  const c = COPY[lang];

  const taskId = params.get('task');
  const task = taskId ? planTaskDetails[taskId] : undefined;
  const id = task ? taskId! : null;
  const via: Via = params.get('via') === 'coach' && id ? 'coach' : params.get('via') === 'chat' || !id ? 'chat' : 'task';
  // The task's own origin (Plan, Home or an item's page), carried on like C12 does
  const origin = taskOrigin(params);
  const carry = id ? `?task=${id}${origin.carry}` : '';

  // What the gate is about: the task, or the Figma sample
  const sample = SAMPLE[lang][hardStop ? 'stop' : 'middle'];
  const es = id && lang === 'es' ? TASK_ES[id] : undefined;
  const subject = task ? (es?.title ?? task.title) : sample.task;
  const riskText = task ? (es?.safety ?? task.safety) : sample.risk;
  const electrical = !task || /^Electrical/.test(task.item);

  // Navigation
  const coachMe = () => flow.go('C26', carry || undefined);
  // Same as C12's Hire a pro: a New job filled in from this task
  const getPro = () => flow.go('C13', carry || undefined);
  const back =
    via === 'chat' ? () => flow.go('C09') : via === 'coach' ? () => flow.go('C26', carry) : () => flow.go('C12', carry);

  // Demo card: show the other language / the other band
  const toggle = (key: string, value: string | null) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (value) n.set(key, value);
        else n.delete(key);
        return n;
      },
      { replace: true },
    );
  useDemoActions([
    { label: lang === 'es' ? 'English' : 'Español', onClick: () => toggle('lang', lang === 'es' ? null : 'es') },
    { label: hardStop ? 'Check before you start' : 'Pro needed (hard stop)', onClick: () => toggle('state', hardStop ? null : 'hardstop') },
  ]);

  const pageTitle = hardStop ? c.stopTitle : c.title;

  const body = (
    <>
      <div className="hc-c92-band">
        {hardStop ? <StatusPill label={c.stopBand} tone="danger" /> : <StatusPill label={c.band} tone="warning" />}
      </div>
      <h1 className="hc-h3">{subject}</h1>
      <section className={['hc-c92-risk', hardStop && 'hc-c92-risk--stop'].filter(Boolean).join(' ')}>
        <h2 className="hc-c92-risk__title">{hardStop ? c.why : c.risk}</h2>
        <p className="hc-medium">
          {c.pending} {riskText}
          {hardStop && ` ${c.unlock}`}
        </p>
      </section>
      {hardStop ? (
        <p className="hc-medium hc-muted">{electrical ? c.explainElectrician : c.explainPro}</p>
      ) : (
        <>
          <p className="hc-medium hc-muted">{c.proCan}</p>
          <p className="hc-small hc-muted">{c.record}</p>
        </>
      )}
    </>
  );

  // Hard stop: quotes first, then the way back; middle band: coach me, with Get a pro instead at the same size
  const primary = hardStop ? { label: c.quotes, onClick: getPro } : { label: c.continue, onClick: coachMe };
  const secondary = hardStop ? { label: c.back[via], onClick: back } : { label: c.getPro, onClick: getPro };

  if (device === 'mobile') {
    return (
      <MobileShell
        header={{ title: pageTitle, onBack: back }}
        bottom={
          <div className="hc-c92-actions">
            <Button fullWidth onClick={primary.onClick}>
              {primary.label}
            </Button>
            <Button variant="secondary" fullWidth onClick={secondary.onClick}>
              {secondary.label}
            </Button>
          </div>
        }
      >
        {body}
      </MobileShell>
    );
  }

  // Breadcrumb of the real path: Agent / …, or <task origin> / <task> / …, or … / <task> / DIY coach / …
  const crumbs =
    via === 'chat'
      ? { parent: 'Agent', parentTo: screenPath('C09'), trail: [], nav: 'agent' as const }
      : {
          parent: origin.parent,
          parentTo: origin.parentTo,
          nav: origin.nav,
          trail: [
            ...origin.trail,
            { label: task!.title, to: `${screenPath('C12')}${carry}` },
            ...(via === 'coach' ? [{ label: 'DIY coach', to: `${screenPath('C26')}${carry}` }] : []),
          ],
        };

  return (
    <WebShell nav={crumbs.nav}>
      <div className="hc-c92-web">
        <ConsoleBreadcrumb parent={crumbs.parent} parentTo={crumbs.parentTo} trail={crumbs.trail} current={pageTitle} />
        <div className="hc-c92-web__card" lang={lang}>
          {body}
          <div className="hc-c92-web__actions">
            <Button onClick={primary.onClick}>{primary.label}</Button>
            <Button variant="secondary" onClick={secondary.onClick}>
              {secondary.label}
            </Button>
          </div>
        </div>
      </div>
    </WebShell>
  );
}
