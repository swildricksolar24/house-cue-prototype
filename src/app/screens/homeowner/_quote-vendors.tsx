import type { ReactNode } from 'react';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { plural } from '../../format';
import { useNewUser } from '../../prototype/newUser';
import { ExplainedTitle } from '../../shells/Explainer';
import { favoritesChanged } from './_find-pro-views';
import { daysOld, isFavorite, projectMoney as money, type AskedBy, type Project, type ProjectQuote } from './_project-data';
import { initials } from './_project-parts';
import type { RecommendedPro } from './_project-state';
import { vendorFacts, type VendorInfo } from './_vendor-picker';
import './_quote-page.css';

/**
 * Review change (quote page, Who Was Asked): each pro the request went to, with what helps you judge them at a glance: who
 * picked them, whether you've used them, how good and how near they are, and where their quote is. A click opens their
 * profile in a flyout (_pro-flyout.tsx). Pros you recommended to HouseCue are listed until they join and can quote.
 */

export const quoteWord = (q: ProjectQuote, over: boolean): { label: string; tone: StatusTone } =>
  ({
    in: { label: 'Quoted', tone: 'info' as const },
    waiting: { label: over ? 'Didn’t quote' : 'Waiting', tone: 'neutral' as const },
    chosen: { label: 'Chosen', tone: 'success' as const },
    'not-chosen': { label: 'Not chosen', tone: 'neutral' as const },
    declined: { label: 'Declined', tone: 'neutral' as const },
  })[q.status];

export const ASKED_BY: Record<AskedBy, string> = { you: 'You picked', agent: 'Agent recommended', recommended: 'You recommended' };
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
/** Whether they've looked at it (sample): never right after they're asked */
export const hasOpened = (q: ProjectQuote, reported: string) => q.status !== 'waiting' || (daysOld(q.asked ?? reported) !== 0 && hash(q.id) % 3 !== 0);

/** Who picked them, and whether you've used them before */
export function ProTags({ q, favorite = true }: { q: ProjectQuote; /** false where there's a Favorite button */ favorite?: boolean }) {
  return (
    <span className="hc-qv-tags">
      <StatusPill label={ASKED_BY[q.askedBy]} tone={q.askedBy === 'agent' ? 'info' : 'success'} />
      <StatusPill label={q.jobsWithYou ? `Used before · ${plural(q.jobsWithYou, 'job')}` : 'New to you'} tone="neutral" />
      {favorite && isFavorite(q.pro) && <StatusPill label="Favorite" tone="neutral" />}
    </span>
  );
}
/** "Heating and cooling · ★ 4.8 (312) · 3 mi, Phoenix · $$" */
export const factsLine = (q: ProjectQuote, f: VendorInfo) => [q.trade, q.rating ? `★ ${q.rating}${q.reviews ? ` (${q.reviews})` : ''}` : 'No reviews yet', `${f.miles} mi, ${f.city}`, '$'.repeat(f.price)].join(' · ');

const ORDER: Record<ProjectQuote['status'], number> = { chosen: 0, in: 1, waiting: 2, 'not-chosen': 3, declined: 4 };
export const inOrder = (quotes: ProjectQuote[]) => [...quotes].sort((a, b) => ORDER[a.status] - ORDER[b.status]);

export function VendorsCard({ p, mobile, open, asked, estimates, onOpen, onReview, onNudge, onMore, onRecommend }: { p: Project; mobile: boolean; /** It can still change */ open: boolean; asked: boolean; estimates: Record<string, string>; onOpen: (name: string) => void; onReview: (name: string) => void; onNudge: (names: string[]) => void; onMore: () => void; onRecommend: () => void }) {
  const fresh = useNewUser() === 'homeowner';
  favoritesChanged.useChanges();
  const nudged = p.mine.nudged ?? [];
  const joining = (p.mine.recommended ?? []).filter((r) => !r.joined);
  const list = asked ? inOrder(p.quotes) : [];
  const waiting = list.filter((q) => q.status === 'waiting');
  const quoted = list.filter((q) => q.price && q.status !== 'waiting').length;
  // Everyone still to answer, except the ones reminded already
  const toNudge = open ? [...waiting.map((q) => q.pro), ...joining.map((r) => r.name)].filter((n) => !nudged.includes(n)) : [];
  const status = (q: ProjectQuote) => {
    if (estimates[q.pro]) return `Estimate visit ${estimates[q.pro]}`;
    if (q.price && q.status !== 'waiting') return [q.earliest && `Can come ${q.earliest}`, q.warranty].filter(Boolean).join(' · ');
    if (!open) return `Asked ${(q.asked ?? p.reported).replace(/^Today/, 'today')}`;
    return [`Asked ${(q.asked ?? p.reported).replace(/^Today/, 'today')}`, hasOpened(q, p.reported) ? 'opened it, no quote yet' : 'not opened yet', nudged.includes(q.pro) ? 'nudged today' : p.quotesDue && `due ${p.quotesDue}`].filter(Boolean).join(' · ');
  };
  const nudge = (name: string) => (
    <Button variant="secondary" size="small" disabled={nudged.includes(name)} aria-label={nudged.includes(name) ? `${name} was nudged today` : `Nudge ${name}`} onClick={() => onNudge([name])}>
      {nudged.includes(name) ? 'Nudged' : 'Nudge'}
    </Button>
  );
  const row = (name: string, tags: ReactNode, lines: string[], end: ReactNode, action: ReactNode) => (
    <li key={name} className="hc-qv-row" onClick={(e) => !(e.target as HTMLElement).closest('button') && onOpen(name)}>
      <span className="hc-proj-avatar hc-proj-avatar--small" aria-hidden>
        {initials(name)}
      </span>
      <div className="hc-qv-row__text">
        <button type="button" className="hc-medium-semibold hc-qv-name hc-focus-ring" title={`See ${name}’s profile`} onClick={() => onOpen(name)}>
          {name}
        </button>
        {tags}
        {lines.filter(Boolean).map((l, i) => (
          <span key={l} className={i ? 'hc-small' : 'hc-small hc-muted'}>
            {l}
          </span>
        ))}
      </div>
      <div className="hc-qv-row__end">
        {end}
        {action}
      </div>
    </li>
  );
  return (
    <Card padding={mobile ? 'medium' : 'large'} gap={3} aria-labelledby="hc-quote-vendors">
      <div className="hc-proj-card-head">
        <div>
          <ExplainedTitle k="quote-vendors">
            <h2 id="hc-quote-vendors" className="hc-large-bold">
              Who Was Asked
            </h2>
          </ExplainedTitle>
          {list.length > 0 && (
            <p className="hc-small hc-muted">
              {[`${list.length} asked`, `${quoted} quoted`, waiting.length > 0 && open && `${waiting.length} still to answer`, joining.length > 0 && `${joining.length} joining HouseCue`].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
        {open && asked && (
          <div className="hc-proj-row">
            {toNudge.length > 1 && (
              <Button variant="secondary" size="small" leadingIcon="notification" onClick={() => onNudge(toNudge)}>
                Nudge All ({toNudge.length})
              </Button>
            )}
            <Button size="small" leadingIcon="plus" onClick={onMore}>
              Get More Quotes
            </Button>
          </div>
        )}
      </div>
      {list.length || joining.length ? (
        <ul className="hc-qv-list">
          {list.map((q) => {
            const word = quoteWord(q, !open);
            return row(
              q.pro,
              <ProTags q={q} />,
              [factsLine(q, vendorFacts(q.pro, q.trade, fresh)), status(q)],
              <>
                {q.price && q.status !== 'waiting' && <span className="hc-large-bold">{money(q.price)}</span>}
                <StatusPill label={word.label} tone={word.tone} />
              </>,
              q.price && q.status !== 'waiting' ? (
                <Button variant="secondary" size="small" aria-label={`Review ${q.pro}’s quote`} onClick={() => onReview(q.pro)}>
                  Review Quote
                </Button>
              ) : open ? (
                nudge(q.pro)
              ) : null,
            );
          })}
          {joining.map((r: RecommendedPro) =>
            row(
              r.name,
              <span className="hc-qv-tags">
                <StatusPill label={ASKED_BY.recommended} tone="success" />
                <StatusPill label="New to HouseCue" tone="neutral" />
              </span>,
              [r.trade, nudged.includes(r.name) ? 'Invited today · nudged today' : 'Invited today · your request is their first once they join'],
              <StatusPill label="Invited to join" tone="neutral" />,
              open ? nudge(r.name) : null,
            ),
          )}
        </ul>
      ) : (
        <p className="hc-medium hc-muted">{open ? 'No one yet. Approve the request and your agent asks 3 trusted pros near you.' : 'No pros were asked.'}</p>
      )}
      {open && asked && (
        <div className="hc-qv-recommend">
          <Icon name="megaphone" size={20} />
          <p className="hc-small">
            <strong>Know a good pro who isn’t on HouseCue?</strong> Recommend them, and this can be their first request.
          </p>
          <Button variant="secondary" size="small" onClick={onRecommend}>
            Recommend a Pro
          </Button>
        </div>
      )}
    </Card>
  );
}
