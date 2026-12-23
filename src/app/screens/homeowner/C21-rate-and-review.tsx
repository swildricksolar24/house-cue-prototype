import { useRef, useState } from 'react';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { SettingRow } from '../../../components/SettingRow/SettingRow';
import { emptyDraft, readReviews, saveReview, draftOf, type Draft } from '../../feedback/feedback';
import { answeredText, ReviewForm } from '../../feedback/ReviewForm';
import { useDemoActions } from '../../prototype/DemoTools';
import { useFlow } from '../../prototype/flow';
import { useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import './C21-rate-and-review.css';

const PUBLIC_NOTE =
  'Public: shown on Zephyrline’s profile and quotes when you submit. Open until Nov 27 (14 days). The pro also rates working with you; that rating is private.';
const PRO = 'Zephyrline HVAC';
const REVIEW_ID = 'c21-ac-repair';
const FACTS = { quote: true };

/**
 * C21 Rate and review ("Rate your vendor") — Figma mobile 217:32310, web 217:32969 (J1 Payment & review step 3).
 * Public review, published on submit, open 14 days after sign-off.
 * Review change (richer reviews): Figma's stars, tags and text are now the shared review form (feedback/ReviewForm.tsx):
 * the work, the price, how quickly they responded and whether you'd hire them again, with only the stars required. It
 * goes to My Reviews and counts on the pro's profile (C15).
 */
export default function RateAndReview(_: ScreenProps) {
  const { device } = usePrototype();
  const flow = useFlow();
  const fresh = useNewUser() === 'homeowner';
  // Review change: the form starts blank for everyone; the sample review is the helper menu's Homeowner Demo fill-in.
  // Opened again after submitting, it shows what you sent
  const [draft, setDraft] = useState<Draft>(() => {
    const left = readReviews(fresh).find((r) => r.id === REVIEW_ID);
    return left ? draftOf(left) : emptyDraft();
  });
  const [error, setError] = useState(false);
  const [preferred, setPreferred] = useState(true);
  const formTop = useRef<HTMLDivElement>(null);
  useDemoActions([
    {
      label: 'Homeowner Demo',
      onClick: () =>
        setDraft({
          stars: 5,
          text: 'Fast and tidy. Explained what failed and showed me the old part.',
          privateNote: 'A text when running late would help.',
          photos: [],
          answers: { done: 'Yes, on the first visit', quality: 'Excellent', arrival: 'A little late', clean: 'Spotless', praise: 'Explained the work,Showed photos,Fast', price: 'Fair', matched: 'More, but I agreed first', reply: 'Within an hour', quote: 'Same day', updates: 'Always', again: 'Definitely' },
        }),
    },
  ]);

  const submit = () => {
    if (!draft.stars) {
      setError(true);
      formTop.current?.querySelector('.hc-review__top')?.scrollIntoView({ block: 'center' });
      formTop.current?.querySelector<HTMLElement>('.hc-review__star')?.focus({ preventScroll: true });
      return;
    }
    saveReview({ id: REVIEW_ID, pro: PRO, job: 'AC repair', left: 'Nov 18, 2026', isNew: true, ...FACTS, ...draft, text: draft.text.trim(), privateNote: draft.privateNote.trim() }, fresh);
    flow.goNext();
  };

  const form = (
    <div ref={formTop}>
      <ReviewForm value={draft} onChange={setDraft} facts={FACTS} error={error} />
    </div>
  );
  const preferredRow = (
    <SettingRow
      title="Add to my preferred HVAC pros"
      description="Your agent asks them first next time"
      checked={preferred}
      onCheckedChange={setPreferred}
    />
  );

  if (device === 'mobile') {
    return (
      <MobileShell
        header={{ title: 'Rate your vendor' }}
        bottom={<BottomActions primaryLabel="Submit review" onPrimary={submit} secondaryLabel="Skip" onSecondary={flow.goNext} />}
      >
        <h2 className="hc-h3">How did Zephyrline HVAC do?</h2>
        {form}
        <p className="hc-small hc-muted">{PUBLIC_NOTE}</p>
        {preferredRow}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="jobs">
      <div className="hc-web">
        <h1 className="hc-h2">Rate your vendor: Zephyrline HVAC</h1>
        <div className="hc-web__cols">
          <Card className="hc-c21-card--form" padding="large" gap={0}>
            <p className="hc-small hc-muted">AC repair · Thu, Nov 13 · $374</p>
            {form}
            <p className="hc-small hc-muted">{PUBLIC_NOTE}</p>
            {preferredRow}
            <div className="hc-c21-actions">
              <Button onClick={submit}>Submit review</Button>
              <Button variant="secondary" onClick={flow.goNext}>
                Skip
              </Button>
              <span className="hc-small hc-muted">{answeredText(draft, FACTS)}</span>
            </div>
          </Card>
          <Card className="hc-c21-card--side" padding="large" gap={0}>
            <h2 className="hc-large-bold">How reviews work</h2>
            <p className="hc-small hc-muted">
              Your review is public and is posted when you submit, after an automatic check. It shows your first name and the
              month, on the pro’s profile and quotes, apart from their trust score. You can edit it for 30 days. Reviews stay
              open for 14 days after sign-off. The pro rates working with you privately; that rating feeds your customer score
              (Account ›{' '}
              <button type="button" className="hc-c21-inline-link" onClick={() => flow.go('C78')}>
                Your customer score
              </button>
              ).
            </p>
          </Card>
        </div>
      </div>
    </WebShell>
  );
}
