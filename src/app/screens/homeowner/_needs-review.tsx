import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { useFlow } from '../../prototype/flow';
import './_needs-review.css';

/**
 * Review change: the way into "Is this yours?" (C93) from Documents (C24) and Found in your email (C45): the documents
 * HouseCue filed but isn't sure belong to this home. From email, C93's back returns to C45.
 */
export function NeedsReviewBanner({ fromEmail = false }: { fromEmail?: boolean }) {
  const flow = useFlow();
  return (
    <Banner tone="info" title="3 documents need a quick look" className="hc-needs-review">
      We’re not sure these are yours. Confirm each one, or move it to Unsorted.
      <span className="hc-needs-review__action">
        <Button size="small" variant="secondary" onClick={() => flow.go('C93', fromEmail ? '?from=email' : undefined)}>
          Review documents
        </Button>
      </span>
    </Banner>
  );
}
