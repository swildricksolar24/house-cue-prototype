import { ensureQuoteConvo, getChat, isMember, PRO, quoteConvos, quoteSent, sendMessage, useMessagesChanged } from '../../messages/store';
import { getOwnerJobs, useOwnerJobs } from '../../prototype/ownerJobs';
import { openFor, toConfirm, useQuestionsChanged } from '../../questions/store';
import { PRO_NAME, saveSentQuote, useStandingChanged, type SentQuote } from '../../standing/store';
import { QUOTE_REQUESTS } from '../../data/quotes';
import { buildProject, findProjectBase, setProjectState, useProjectStates, type Project, type ProjectQuote } from '../homeowner/_project-data';
import { getProjectEdit, useProjectEdits } from '../homeowner/_project-edits';
import { withEdit } from '../homeowner/_project-parts';
import { getProjectState, withLog } from '../homeowner/_project-state';

/**
 * Review change (requests both sides share): the homeowner requests the signed-in pro (Copperwick Pipe Co.) was asked
 * about, read from the homeowner's own records: the sample ones with a Copperwick quote (data/quotes.ts, Q-3109) and any
 * sent from Request Quotes this visit with Copperwick on it. What the homeowner told their agent, asked, declined or chose
 * shows here at once, and the quote sent here is the one they compare. The other requests on V09 are drawn samples.
 */
export type LiveRequest = {
  /** The record's id: ?request= on V09 and V10, ?job= on V12 */
  id: string;
  ref: string;
  p: Project;
  mine: ProjectQuote;
  /** new: to quote; quoted; declined by the homeowner; won; lost: someone else was chosen; closed: they cancelled it */
  state: 'new' | 'quoted' | 'declined' | 'won' | 'lost' | 'closed';
  area: string;
  /** The homeowner's questions this pro hasn't answered or confirmed */
  toAnswer: number;
  /** Told it's behind, and not changed since */
  behind: boolean;
};

/** Before booking a pro sees the area, never the street (the homeowner's request says so) */
const AREA = 'Phoenix 85015';
/** V09's name for the flush, kept for the links that use it */
const ALIAS: Record<string, string> = { 'water-heater-flush': 'Q-3109' };

export function liveRequest(id: string | null): LiveRequest | undefined {
  const key = id ? (ALIAS[id] ?? id) : '';
  const base = key ? findProjectBase(key, []) : undefined;
  if (!base || base.direct) return undefined;
  const p = withEdit(buildProject(base, getProjectState(key)), getProjectEdit(key));
  const mine = p.quotes.find((q) => q.pro === PRO_NAME);
  if (!mine || !p.quoteRef) return undefined;
  const state = mine.status === 'chosen' ? 'won' : mine.status === 'not-chosen' ? 'lost' : mine.status === 'declined' ? 'declined' : p.closed || (mine.status === 'waiting' && p.quotes.some((q) => q.status === 'chosen')) ? 'closed' : mine.status === 'waiting' ? 'new' : 'quoted';
  return {
    id: key,
    ref: p.quoteRef,
    p,
    mine,
    state,
    area: AREA,
    toAnswer: openFor(p.quoteRef, PRO).length + toConfirm(p.quoteRef, PRO).length,
    behind: state === 'quoted' && p.mine.feedback?.[PRO_NAME]?.kind === 'behind',
  };
}

export const liveRequests = (): LiveRequest[] => [...getOwnerJobs().map((j) => j.id), ...QUOTE_REQUESTS.filter((r) => r.quotes.some((q) => q.pro === PRO_NAME)).map((r) => r.id)].flatMap((id) => liveRequest(id) ?? []);

/** Re-renders when either side changes something */
export function useLiveRequests(): LiveRequest[] {
  useProjectStates();
  useOwnerJobs();
  useProjectEdits();
  useQuestionsChanged();
  useMessagesChanged();
  useStandingChanged();
  return liveRequests();
}

/** Sends the quote, or a change to it: it's in the homeowner's Compare, and in the conversation */
export function sendLiveQuote(r: LiveRequest, quote: Omit<SentQuote, 'from'>) {
  const first = r.state === 'new';
  const was = r.mine.price;
  saveSentQuote(r.id, { ...quote, from: first || was === quote.price ? r.mine.revisedFrom : was });
  if (!first)
    setProjectState(r.id, (s) => {
      // Changed: it's worth another look, and being told it's behind is dealt with
      const { [PRO_NAME]: _, ...feedback } = s.feedback ?? {};
      return withLog({ ...s, feedback, reviewed: s.reviewed?.filter((n) => n !== PRO_NAME) }, `${PRO_NAME} changed their quote`, was === quote.price ? undefined : `$${was?.toLocaleString('en-US')} to $${quote.price.toLocaleString('en-US')}`);
    });
  const { chatId, convoId } = ensureQuoteConvo(PRO, r.ref, r.p.title, []);
  const price = `$${quote.price.toLocaleString('en-US')}`;
  quoteSent(chatId, convoId, PRO, quote.price, `${first ? `Thanks for the request! My quote is ${price}.` : `I’ve updated my quote. It’s ${price}.`} I can come ${quote.earliest}.${quote.note ? ` ${quote.note}` : ''}`);
}

/** The pro can't take it: they're off the homeowner's list, and the homeowner is told. Why stays with HouseCue */
export function passOn(r: LiveRequest) {
  const { chatId, convoId } = ensureQuoteConvo(PRO, r.ref, r.p.title, []);
  sendMessage(chatId, convoId, PRO, 'Thanks for asking. We can’t take this one on.');
  setProjectState(r.id, (s) => withLog({ ...s, passed: [...(s.passed ?? []), PRO_NAME] }, `${PRO_NAME} can’t take this one`, 'They’re off your list of vendors.'));
}

/** This pro's conversation about it */
export const liveConvo = (ref: string) => quoteConvos(ref).find((c) => { const chat = getChat(c.chatId); return !!chat && isMember(chat, PRO); });
