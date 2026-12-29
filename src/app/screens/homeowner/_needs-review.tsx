import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { useFlow } from '../../prototype/flow';
import { useReviewQueue } from './_documents';
import './_needs-review.css';

/**
 * Review change: the way into "Is this yours?" (C93) from Found in your email (C45): the documents your agent found but
 * isn't sure belong to this home; gone once they're all answered. C93's back returns to C45. (Documents asks about them in
 * its own list, under Needs You.)
 */
export function NeedsReviewBanner() {
  const flow = useFlow();
  const n = useReviewQueue().queue.length;
  if (!n) return null;
  return (
    <Banner tone="info" title={`${n} ${n === 1 ? 'document needs' : 'documents need'} a quick look`} className="hc-needs-review">
      Your agent isn’t sure {n === 1 ? 'this is' : 'these are'} yours.
      <span className="hc-needs-review__action">
        <Button size="small" variant="secondary" onClick={() => flow.go('C93', '?from=email')}>
          Review Documents
        </Button>
      </span>
    </Banner>
  );
}
