import type { ReactNode } from 'react';
import { legalPdf } from '../data/legal';
import './SiteFooter.css';

/** Simple outline marks for the footer's social links (no social icons in HC/Icon yet) */
const socials: { name: string; icon: ReactNode }[] = [
  {
    name: 'Facebook',
    icon: <path d="M15 4h-2.5A3.5 3.5 0 0 0 9 7.5V10H7v3h2v7h3v-7h2.5l.5-3h-3V8a1 1 0 0 1 1-1H15z" />,
  },
  {
    name: 'Instagram',
    icon: (
      <>
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" />
      </>
    ),
  },
  { name: 'X', icon: <path d="M4.5 4.5l15 15M19.5 4.5l-15 15" /> },
  {
    name: 'LinkedIn',
    icon: (
      <>
        <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
        <path d="M8 10.5v6M8 7.5v.01M12 16.5v-6M12 13a2.5 2.5 0 0 1 5 0v3.5" />
      </>
    ),
  },
  {
    name: 'YouTube',
    icon: (
      <>
        <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
        <path d="M10.5 9.5l4 2.5-4 2.5z" fill="currentColor" />
      </>
    ),
  },
];

/**
 * Footer of every page: signed-out (landing C39 + the four top-bar pages) and, as a review change, every signed-in
 * web page (WebShell). Review change: "© <current year> HouseCue.
 * All rights reserved." in the centre, Terms · Privacy on the right ("Are you a pro? Join HouseCue", "Request account
 * deletion" and "Español" removed). Stacks on narrow screens.
 */
export function SiteFooter() {
  // Review change: Terms and Privacy open the placeholder PDFs (lorem ipsum) in a new tab, see data/legal.ts
  return (
    <footer className="hc-small hc-muted hc-site-footer">
      {/* Review change: social icons on the left. Placeholders: HouseCue has no social accounts yet, so they go nowhere. */}
      <ul className="hc-site-footer__social" aria-label="HouseCue on social media">
        {socials.map((s) => (
          <li key={s.name}>
            <button type="button" aria-label={`HouseCue on ${s.name}`} title={s.name}>
              <svg width="15.625" height="15.625" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                {s.icon}
              </svg>
            </button>
          </li>
        ))}
      </ul>
      <p className="hc-site-footer__links">
        <a href={legalPdf.terms} target="_blank" rel="noopener noreferrer">
          Terms
        </a>{' '}
        ·{' '}
        <a href={legalPdf.privacy} target="_blank" rel="noopener noreferrer">
          Privacy
        </a>
      </p>
      <p className="hc-site-footer__copyright">© {new Date().getFullYear()} HouseCue. All rights reserved.</p>
    </footer>
  );
}
