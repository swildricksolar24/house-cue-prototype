import { isMember, getChat, messagesOf, OWNER, quoteConvos, useMessagesChanged } from '../messages/store';
import { plural } from '../format';
import { vendorId } from '../questions/store';
import type { Project } from '../screens/homeowner/_project-data';
import { useStandingChanged, viewsOf } from './store';

/**
 * Review change (customer interest): how interested a homeowner looks in one vendor's quote, for that vendor: how often
 * they've opened it, what they've written and asked, whether they asked for a visit, and whether they've turned others down
 * and kept this one. It's a sign, not a promise; it never says who the others are.
 */
export type InterestLevel = 0 | 1 | 2 | 3;
export type Interest = { level: InterestLevel; label: string; advice: string; signs: { label: string; value: string }[] };

export const INTEREST_LABEL: Record<InterestLevel, string> = { 0: 'Not Opened Yet', 1: 'Just Looking', 2: 'Interested', 3: 'Very Interested' };
const ADVICE: Record<InterestLevel, string> = {
  0: 'They haven’t opened your quote yet. A short message can help.',
  1: 'They’ve started looking. A short message about what’s included can help.',
  2: 'They’re weighing it up. Answer anything they’ve asked to stay in it.',
  3: 'Strong signs. Reply quickly and keep a visit time free.',
};

export const useInterestChanges = () => (useStandingChanged(), useMessagesChanged());

export function interestOf(p: Project, pro: string): Interest {
  const id = vendorId(pro);
  const seen = viewsOf(p.quoteRef, id);
  const convo = p.quoteRef ? quoteConvos(p.quoteRef).find((c) => { const chat = getChat(c.chatId); return !!chat && isMember(chat, id); }) : undefined;
  const wrote = convo ? messagesOf(convo.chatId, OWNER).filter((m) => m.convoId === convo.id && m.from === OWNER) : [];
  const asked = wrote.reduce((n, m) => n + (m.questions?.length ?? 0), 0);
  const messages = wrote.filter((m) => !m.questions?.length).length;
  const visit = p.mine.estimates?.[pro];
  const others = p.quotes.filter((q) => q.pro !== pro && q.price && q.status !== 'waiting');
  const out = others.filter((q) => q.status === 'declined').length;
  const score = Math.min(3, seen.n) + Math.min(3, asked + messages) + (visit ? 3 : 0) + (out ? 2 : 0) + (out && out === others.length ? 2 : 0);
  // Questions alone went to every vendor with the request, so unopened with nothing else is no sign yet
  // Told it's behind: they'd still take a better one, but it isn't the one they want as it is
  const behind = p.mine.feedback?.[pro]?.kind === 'behind';
  const level: InterestLevel = !seen.n && !messages && !visit ? 0 : score >= 6 && !behind ? 3 : score >= 3 ? 2 : score ? 1 : 0;
  return {
    level,
    label: INTEREST_LABEL[level],
    advice: ADVICE[level],
    signs: [
      { label: 'Opened your quote', value: seen.n ? `${plural(seen.n, 'time')}${seen.today ? ', last today' : ''}` : 'Not yet' },
      { label: 'Wrote to you', value: [messages && plural(messages, 'message'), asked && plural(asked, 'question')].filter(Boolean).join(', ') || 'Not yet' },
      { label: 'Asked you to visit', value: visit ?? 'Not yet' },
      ...(others.length ? [{ label: 'Other quotes turned down', value: out ? `${out} of ${others.length}, and kept yours` : 'None yet' }] : []),
    ],
  };
}
