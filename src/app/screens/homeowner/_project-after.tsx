import { useState } from 'react';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { draftOf, projectReviewId, readReviews, reviewsChanged, saveReview } from '../../feedback/feedback';
import { ReviewDialog } from '../../feedback/ReviewForm';
import { saveBookedJob } from '../../prototype/ownerJobs';
import { FormDialog } from '../../shells/EditDialog';
import { SayDialog } from './_project-agent';
import { projectMoney as money, setProjectState, type Project } from './_project-data';
import { FeedbackSoFar } from './_project-feedback';
import { coverEnded, draftSay, sendSay, type Say } from './_project-watch';

/**
 * Review change: what you do once a project is finished, each a pop-up shared by its page (_project-page.tsx) and its
 * flyout on the Projects list (_project-flyout.tsx): review the pro, say it came back, book them again.
 */

/** Your review of this project, once there's one */
export function useMyReview(p: Project, fresh: boolean) {
  reviewsChanged.useChanges();
  return readReviews(fresh).find((r) => r.id === projectReviewId(p.id));
}

export function ReviewProDialog({ p, fresh, onDone, onCancel }: { p: Project; fresh: boolean; onDone: (message: string) => void; onCancel: () => void }) {
  const mine = useMyReview(p, fresh);
  return (
    <ReviewDialog
      title={mine ? `Your review of ${p.pro?.name}` : `How did ${p.pro?.name ?? 'the pro'} do?`}
      description={`${p.title} · ${p.ref}`}
      reminder={!mine && <FeedbackSoFar p={p} />}
      initial={mine && draftOf(mine)}
      facts={{ quote: !!p.quoteRef }}
      onlyYou={mine ? mine.private : p.payDirect}
      submitLabel={mine ? 'Save' : undefined}
      cancelLabel={mine ? 'Cancel' : undefined}
      onSave={(d) => {
        saveReview({ id: projectReviewId(p.id), pro: p.pro?.name ?? '', job: p.title, left: 'Nov 18, 2026', quote: !!p.quoteRef, isNew: true, private: (mine ? mine.private : p.payDirect) || undefined, ...d }, fresh);
        onDone(p.payDirect ? 'Saved. Only you see this rating.' : mine ? 'Your review is updated.' : 'Thanks. Your review is in My Reviews, and your answers count on their profile.');
      }}
      onCancel={onCancel}
    />
  );
}

/** It came back after sign-off: say what, then see the message to the pro */
export function CameBackDialog({ p, onDone, onCancel }: { p: Project; onDone: (message: string) => void; onCancel: () => void }) {
  const [saying, setSaying] = useState<Say | null>(null);
  if (saying)
    return (
      <SayDialog
        key="say"
        p={p}
        say={saying}
        onSend={(words) => {
          sendSay(p, saying, words);
          setProjectState(p.id, (s) => ({ ...s, cameBack: saying.on }));
          onDone(`${saying.title}. It’s in Activity, word for word.`);
        }}
        onCancel={onCancel}
      />
    );
  return (
    <FormDialog
      key="what"
      title="What Came Back?"
      description={`${p.warranty && !coverEnded(p) ? `You’re covered until ${p.warranty.until}. ` : ''}Next you’ll see the message to ${p.pro?.name.replace(/\.$/, '')}.`}
      fields={[{ key: 'note', label: 'What’s happening', field: { kind: 'text', placeholder: 'e.g. It’s dripping again' } }]}
      values={{ note: '' }}
      submitLabel="Continue"
      onSave={(v) => setSaying(draftSay(p, 'back', v.note.replace(/([^.!?])$/, '$1.')))}
      onCancel={onCancel}
    />
  );
}

/** A pro you know, booked again without asking for quotes: a new project with no quote behind it */
export function BookAgainDialog({ p, onBooked, onCancel }: { p: Project; onBooked: (id: string) => void; onCancel: () => void }) {
  const price = money(p.price ?? p.total);
  return (
    <FormDialog
      title={`Book ${p.pro!.name} again`}
      description="No quotes needed: you know them already. If you’d like other prices too, request quotes instead."
      fields={[{ key: 'slot', label: 'Visit Time', field: { kind: 'select', options: ['Mon, Nov 23, 9–11 AM', 'Tue, Nov 24, 1–3 PM', 'Wed, Nov 25, 8–10 AM'] } }]}
      values={{ slot: 'Mon, Nov 23, 9–11 AM' }}
      submitLabel={`Book and Hold ${price}`}
      onSave={(v) => onBooked(saveBookedJob({ title: p.title, item: '', proId: '', proName: p.pro!.name, visit: v.slot, direct: true, price: p.price }).id)}
      onCancel={onCancel}
    >
      <div>
        <DetailRow label="Price Last Time" value={price} />
        <DetailRow label="Held On" value="Visa ending 4242, not charged until you sign off" />
      </div>
    </FormDialog>
  );
}
