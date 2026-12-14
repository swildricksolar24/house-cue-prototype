import { Card } from '../../../components/Card/Card';
import { Icon, type IconName } from '../../../components/Icon/Icon';
// Photos from Unsplash (free Unsplash License), saved 1200px wide:
// - Couple smiling at a tablet, by Vitaly Gariev: https://unsplash.com/photos/JPDkkE7qO1c
// - Wooden front door with cactus, by Sean Benesh: https://unsplash.com/photos/6K_LVfCq--E
// - Technician servicing an outdoor AC unit, by Joel Muniz: https://unsplash.com/photos/L5sEqpQukJI
import homePhoto from './assets/how-1-home-profile.jpg';
import planPhoto from './assets/how-2-upkeep-plan.jpg';
import proPhoto from './assets/how-3-pro-booked.jpg';
import './_how-it-works.css';

type Step = { photo: string; alt: string; title: string; tag: string; tagIcon: IconName; body: string; points: string[] };

const STEPS: Step[] = [
  {
    photo: homePhoto,
    alt: 'A couple smiling at a tablet at home',
    title: 'Tell us about your home',
    tag: 'About 5 minutes',
    tagIcon: 'clock',
    body: 'Start with your address, then add your systems and appliances as you go.',
    points: [
      'Enter your address and we fill in the basics, like year built and size.',
      'Scan an appliance label to fill in the model and serial.',
      'Keep warranties, manuals and invoices in one place.',
    ],
  },
  {
    photo: planPhoto,
    alt: 'A wooden front door between cactus and a potted plant',
    title: 'Get a plan for upkeep',
    tag: 'Ready right away',
    tagIcon: 'calendar',
    body: 'HouseCue builds a maintenance calendar for your climate and your systems.',
    points: [
      'Seasonal tasks for the desert heat: filters, AC tune-ups, roof checks.',
      'Reminders before things are due.',
      'See what’s done and how much life each system has left.',
    ],
  },
  {
    photo: proPhoto,
    alt: 'A technician servicing an outdoor air conditioning unit',
    title: 'Let your agent handle pros',
    tag: 'Always with your OK',
    tagIcon: 'shield',
    body: 'When something needs a pro, your agent does the legwork.',
    points: [
      'Your agent gets quotes from vetted local pros.',
      'Compare price, reviews and the earliest time side by side.',
      'Nothing over your spend limit is booked without your OK, and payment is held until you sign off.',
    ],
  },
];

/**
 * Review change: How it works as three photo cards (was a title and one line each; on the phone, three icon rows).
 * Each card: a photo with the step number, the title, a short tag, an intro line and three points. Used on the landing
 * page (C39, web and phone) and the top bar's How it works page. Web: three in a row, stacked at phone width; phone:
 * stacked.
 */
export function HowItWorksCards({ mobile }: { mobile: boolean }) {
  return (
    <ol className={`hc-how${mobile ? ' hc-how--mobile' : ''}`}>
      {STEPS.map((s, i) => (
        <Card key={s.title} as="li" gap={0} className="hc-how__card">
          <div className="hc-how__photo">
            <img src={s.photo} alt={s.alt} loading="lazy" />
            <span className="hc-how__num" aria-label={`Step ${i + 1}`}>
              {i + 1}
            </span>
          </div>
          <div className="hc-how__body">
            <h3 className={mobile ? 'hc-large-bold' : 'hc-h4'}>{s.title}</h3>
            <p className="hc-small hc-how__tag">
              <Icon name={s.tagIcon} size={16} />
              {s.tag}
            </p>
            <p className="hc-medium hc-muted">{s.body}</p>
            <ul className="hc-how__points">
              {s.points.map((p) => (
                <li key={p} className="hc-medium">
                  <Icon name="check" size={20} className="hc-how__check" />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      ))}
    </ol>
  );
}
