import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../../components/Button/Button';
import { Card } from '../../../components/Card/Card';
import { Icon } from '../../../components/Icon/Icon';
import { ImagePlaceholder } from '../../../components/ImagePlaceholder/ImagePlaceholder';
import { getOwnerJob } from '../../prototype/ownerJobs';
import { ExplainedTitle } from '../../shells/Explainer';
import { ageText, type Project } from './_project-data';
import type { ProjectEdit } from './_project-edits';
import { Field, quoteAppliance } from './_project-parts';
import { windowText } from './_quote-choices';
import { shortDay } from './_request-changes';
import { readExtras } from './_task-attachments';
import { PriorityMark } from './_task-fields';

/**
 * Review change (quote page, Details; also Details in the Quotes list's flyout, _quote-flyout.tsx): Your Request, with everything Request Quotes asks, in the form's own order and
 * sections. What you left out says so, so you can see what's missing. The pencil beside the title opens the form.
 * No property: the side menu and the breadcrumb say it.
 */
const None = ({ children }: { children: ReactNode }) => <span className="hc-muted">{children}</span>;

type Props = {
  p: Project;
  edit?: ProjectEdit;
  /** Tighter, as on the phone and in the Quotes list's flyout */
  mobile: boolean;
  /** Who was asked, when they aren't listed under this card */
  vendors?: string;
  /** When the quotes run out, where nothing else says so */
  expires?: string;
  /** Unset once it can't change */
  onEdit?: () => void;
};

export function RequestDetails({ p, edit, mobile, vendors, expires, onEdit }: Props) {
  const navigate = useNavigate();
  const job = getOwnerJob(p.id);
  const mine = readExtras(p.extras);
  const sent = p.phase !== 0;
  const media = p.photos.filter((ph) => ph.phase === 'Reported');
  const sound = edit?.request?.photos ? edit.request.sound : job?.sound;
  const window = edit?.request?.quoteWindow !== undefined ? edit.request : job;
  const appliance = !p.links.length && quoteAppliance(p);
  const age = ageText(p.reported);
  const count = Math.max(p.quotes.length, p.quotesAsked);
  const section = (title: string, children: ReactNode) => (
    <section className="hc-rqd__section" aria-label={title}>
      <h3 className="hc-medium-bold">{title}</h3>
      <dl className="hc-proj-fields">{children}</dl>
    </section>
  );
  return (
    <Card padding={mobile ? 'medium' : 'large'} gap={4} aria-labelledby="hc-proj-about">
      <div className="hc-proj-card-head">
        <div className="hc-proj-row">
          <ExplainedTitle k="quote-about">
            <h2 id="hc-proj-about" className="hc-large-bold">
              Your Request
            </h2>
          </ExplainedTitle>
          {onEdit && (
            <Button variant="tertiary" size="small" icon="edit" aria-label="Edit request" title="Edit request" className="hc-proj-pencil" onClick={onEdit} />
          )}
        </div>
        <span className="hc-small hc-muted">{[p.quoteRef, p.reported !== '—' && `Requested ${p.reported}`, !/ago|today/i.test(p.reported) && age].filter(Boolean).join(' · ')}</span>
      </div>
      {section(
        'What You Need',
        <>
          <Field label="Name" value={p.title} />
          <Field label="Kind of Work" value={p.category} />
          <Field label="Details" value={p.description && p.description !== p.title ? p.description : <None>None added</None>} wide />
          {p.facts.map((f) => (
            <Field key={f.id} label={f.q} value={f.a} />
          ))}
          <Field
            wide
            label="Photos, Video and Sound"
            value={
              media.length || sound ? (
                <span className="hc-proj-thumbs">
                  {media.map((ph) => (
                    <span key={ph.id} className="hc-proj-thumb">
                      <ImagePlaceholder label={ph.label} height={72} />
                    </span>
                  ))}
                  {sound && (
                    <span className="hc-small hc-proj-file-chip">
                      <Icon name="play" size={16} /> Sound, {sound.seconds} seconds
                    </span>
                  )}
                </span>
              ) : (
                <None>None added</None>
              )
            }
          />
          <Field
            wide
            label="Linked To"
            value={
              p.links.length ? (
                <span className="hc-rq-links">
                  {p.links.map((l) => (
                    <Button key={`${l.kind}:${l.id}`} variant="link" onClick={() => navigate(l.to)}>
                      {[l.ref, l.title].filter(Boolean).join(' · ')}
                    </Button>
                  ))}
                </span>
              ) : (
                appliance || <None>Nothing linked</None>
              )
            }
          />
        </>,
      )}
      {section(
        'What Matters Most',
        <Field
          wide
          label="In Order · Vendors See This"
          value={
            p.priorities.length ? (
              <ol className="hc-rq-top">
                {p.priorities.map((f, i) => (
                  <li key={f}>
                    <span className="hc-rq-rank" aria-hidden>
                      {i + 1}
                    </span>
                    {f}
                  </li>
                ))}
              </ol>
            ) : (
              <None>Not picked yet</None>
            )
          }
        />,
      )}
      {section(
        'Who Gets It',
        <>
          <Field label="Handled By" value={p.selfRun ? 'You' : 'Your agent'} />
          <Field label="How Many Quotes" value={count ? String(count) : '3'} />
          <Field label="Vendors" value={sent && p.quotes.length ? (vendors ?? `${p.quotes.length} asked, listed below`) : <None>No one yet</None>} />
        </>,
      )}
      {section(
        'When',
        <>
          <Field
            label="Priority"
            value={
              <span className="hc-proj-priority">
                <PriorityMark priority={p.priority} decorative /> {p.priority}
              </span>
            }
          />
          <Field label="Want Project Completed By" value={p.needBy ? shortDay(p.needBy) : <None>No date set</None>} />
          <Field label="Get Quotes Within" value={window ? `${windowText({ window: window.quoteWindow ?? 0, within: window.quoteWithin })}${p.quotesDue ? `, by ${p.quotesDue}` : ''}` : p.quotesDue ? `By ${p.quotesDue}` : <None>No limit set</None>} />
          {expires && <Field label="Quotes Expire" value={expires} />}
          <Field wide label="When You’re Home" value={p.homeTimes.length ? p.homeTimes.map((h) => <span key={h} className="hc-rq-home">{h}</span>) : <None>Not added</None>} />
        </>,
      )}
      {section(
        'More',
        <>
          <Field label="Budget · Vendors Don’t See This" value={p.budget ?? <None>Not set</None>} />
          <Field label="Before They Visit" value={p.visitNotes ?? <None>Nothing added</None>} />
          <Field
            label="Notes and Files"
            value={
              mine.notes.trim() || mine.attachments.length ? (
                <span className="hc-rqd__files">
                  {mine.notes.trim() && <span>{mine.notes}</span>}
                  {mine.attachments.map((a) => (
                    <span key={a.id} className="hc-small hc-proj-file-chip">
                      <Icon name="document" size={16} /> {a.name}
                    </span>
                  ))}
                </span>
              ) : (
                <None>None added</None>
              )
            }
          />
        </>,
      )}
      {p.triage && (
        <div className="hc-proj-agent">
          <Icon name="agent" size={20} />
          <p className="hc-medium">
            <strong>Your agent: </strong>
            {p.triage}
          </p>
        </div>
      )}
    </Card>
  );
}
