import { ListRow } from '../../../components/ListRow/ListRow';
import { PushCard } from '../../../components/PushCard/PushCard';
import type { IconName } from '../../../components/Icon/Icon';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import type { ScreenProps } from '../registry';
import { Card } from '../../../components/Card/Card';
import './X06-push-and-sms-templates.css';

type Push = { meta?: string; title: string; body: string };
type Sms = { text: string; stop: string };

const en = {
  quotes: { title: 'Quotes are in: 3 of 5 pros replied', body: 'Compare quotes for “AC not cooling” before 6 PM.' },
  approve: { meta: 'HouseCue · 5 min ago', title: 'Approve this booking?', body: 'Zephyrline HVAC · Thu 8–10 AM · $189. Tap to review.' },
  code: { text: 'HouseCue: your code is 482913. It expires in 10 minutes. Never share it.', stop: 'Reply STOP to opt out.' },
} satisfies Record<string, Push | Sms>;

const es = {
  quotes: {
    meta: 'HouseCue · ahora',
    title: 'Cotizaciones listas: respondieron 3 de 5',
    body: 'Compara las cotizaciones de “El aire no enfría” antes de las 6 p. m.',
  },
  approve: {
    meta: 'HouseCue · hace 5 min',
    title: '¿Apruebas esta reserva?',
    body: 'Zephyrline HVAC (ejemplo) · jue 8–10 a. m. · $189. Toca para revisar.',
  },
  code: { text: 'HouseCue: tu código es 482913. Vence en 10 minutos. No lo compartas.', stop: 'Responde STOP para cancelar.' },
} satisfies Record<string, Push | Sms>;

const rules: { icon: IconName; title: string; description: string }[] = [
  { icon: 'check', title: 'Push title up to 50 characters', description: 'Body up to 150. Spanish runs about 30% longer.' },
  { icon: 'caution', title: 'SMS up to 160 characters', description: 'Accents switch to 70 per segment.' },
  { icon: 'lock', title: 'Nothing private on the lock screen', description: 'No amounts owed, no dispute details.' },
  { icon: 'information', title: 'Every SMS ends with STOP', description: 'Opt-out is required by carriers.' },
];

/** SMS preview bubble (Figma "sms": tint fill, 16 radius with a 4 bottom-left tail corner) */
function SmsBubble({ text, stop }: Sms) {
  return (
    <div className="hc-x06-sms" role="group" aria-label="Text message preview">
      <p className="hc-medium">{text}</p>
      <p className="hc-small hc-muted">{stop}</p>
    </div>
  );
}

function PushStack({ items }: { items: Push[] }) {
  return (
    <div className="hc-x06-push">
      {items.map((p) => (
        <PushCard key={p.title} meta={p.meta} title={p.title} body={p.body} />
      ))}
    </div>
  );
}

/**
 * X06 Push and SMS templates — Figma mobile 210:3885 (lock screen with EN + ES pushes and the sign-in code SMS), web
 * 210:3886 (copy review board, not a product screen: English, Spanish and the limits; review change: in one column). Read-only.
 */
export default function PushAndSmsTemplates(_: ScreenProps) {
  const { device } = usePrototype();

  if (device === 'mobile') {
    return (
      <MobileShell
        background="page"
        padding="none"
        bottom={
          <div className="hc-x06-home-indicator" aria-hidden>
            <span />
          </div>
        }
      >
        <div className="hc-x06-mobile">
          <p className="hc-medium hc-muted hc-x06-center-text">Thursday, November 20</p>
          <p className="hc-h1 hc-x06-center-text">9:41</p>
          <PushStack items={[en.quotes, en.approve, es.quotes]} />
          <p className="hc-small hc-muted">Messages</p>
          <SmsBubble {...en.code} />
          <SmsBubble {...es.code} />
        </div>
      </MobileShell>
    );
  }

  return (
    <div className="hc-x06-web">
      <h1 className="hc-h2">Push and SMS templates</h1>
      <p className="hc-large hc-muted">Copy review board: English and Spanish, with limits.</p>
      <div className="hc-x06-web__cols">
        <section className="hc-x06-web__col" aria-label="English">
          <h2 className="hc-large-bold">English</h2>
          <PushStack items={[en.quotes, en.approve]} />
          <SmsBubble {...en.code} />
        </section>
        <section className="hc-x06-web__col" aria-label="Español" lang="es">
          <h2 className="hc-large-bold">Español</h2>
          <PushStack items={[es.quotes, es.approve]} />
          <SmsBubble {...es.code} />
        </section>
        <div className="hc-x06-web__col">
          <Card padding="large" gap={3}>
            <h2 className="hc-large-bold">Limits and rules</h2>
            <div>
              {rules.map((r) => (
                <ListRow key={r.title} icon={r.icon} title={r.title} description={r.description} />
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
