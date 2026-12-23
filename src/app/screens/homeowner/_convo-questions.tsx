import { useState } from 'react';
import { Button } from '../../../components/Button/Button';
import { Icon } from '../../../components/Icon/Icon';
import { QUOTE_REQUESTS } from '../../data/quotes';
import type { Conversation } from '../../messages/store';
import { useOwnerJobs } from '../../prototype/ownerJobs';
import { useTenantInvite } from '../../prototype/tenantInvite';
import { isQuiet, keepQuiet, useQuestionsChanged, vendorId } from '../../questions/store';
import { useProject, type Project } from './_project-data';
import { useProjectEdits } from './_project-edits';
import { withEdit } from './_project-parts';
import { answerSoon, askQuestions, AskDialog, ideasFor } from './_quote-questions';
import { quoteRefOf } from './_record-refs';
import { tenantJobList } from './_tenant-jobs';

/** The quote (or the project it became) with this number */
function useQuoteByRef(ref?: string): Project | undefined {
  const { persona } = useTenantInvite();
  const { jobs } = useOwnerJobs();
  const edits = useProjectEdits();
  const list = tenantJobList(persona);
  const id = ref ? [...jobs.map((j) => j.id), ...QUOTE_REQUESTS.map((r) => r.id), ...list.map((j) => j.id)].find((x) => quoteRefOf(x) === ref) : undefined;
  const p = useProject(id ?? null, list);
  return p && withEdit(p, edits[p.id]);
}

/**
 * Review change (your agent writes the questions): in a vendor's conversation about a quote, over the message box. Your
 * agent's next question, from what's been said so far (each answer can bring a follow-up), to ask in one tap, or Ask
 * Something Else: more from your agent, or your own. Closed, or on a request you handle yourself, it's Ask a Question.
 */
export function ConvoQuestions({ convo, vendor }: { convo: Conversation; /** Its id in Messages */ vendor: string }) {
  useQuestionsChanged();
  const p = useQuoteByRef(convo.quote);
  const [asking, setAsking] = useState(false);
  const q = p?.quotes.find((x) => vendorId(x.pro) === vendor);
  if (!p || !q || p.closed || (q.status !== 'in' && q.status !== 'chosen')) return null;
  const ref = p.quoteRef!;
  const ideas = ideasFor(p, vendor);
  const next = !p.selfRun && !isQuiet(ref, vendor) ? ideas[0] : undefined;
  return (
    <div className="hc-qa-chat">
      {next && (
        <div className="hc-qa-next" role="note" aria-label="Your agent’s next question">
          <Icon name="agent" size={20} />
          <div>
            <p className="hc-small hc-muted">{next.followUp ? 'Your agent would follow up' : 'Your agent would ask'}</p>
            <p className="hc-medium">{next.text}</p>
            <div className="hc-qa-next__actions">
              <Button size="small" variant="secondary" onClick={() => (askQuestions(p, [next.text], ideas, q), answerSoon(ref, vendor))}>
                Ask It
              </Button>
              <Button size="small" variant="tertiary" onClick={() => setAsking(true)}>
                Ask Something Else
              </Button>
            </div>
          </div>
          <Button size="small" variant="tertiary" icon="close" aria-label="Not now" title="Not now" onClick={() => keepQuiet(ref, vendor)} />
        </div>
      )}
      {!next && (
        <Button size="small" variant="tertiary" leadingIcon="help" onClick={() => setAsking(true)}>
          Ask a Question
        </Button>
      )}
      {asking && <AskDialog p={p} q={q} onDone={() => (setAsking(false), answerSoon(ref, vendor))} onCancel={() => setAsking(false)} />}
    </div>
  );
}
