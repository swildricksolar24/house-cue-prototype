import { Fragment, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { Chip, ChipGroup } from '../../../components/Chip/Chip';
import { Input } from '../../../components/Input/Input';
import { Select } from '../../../components/Select/Select';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { StatTile } from '../../../components/StatTile/StatTile';
import { StatusPill, type StatusTone } from '../../../components/StatusPill/StatusPill';
import { useDemoActions } from '../../prototype/DemoTools';
import type { ScreenProps } from '../registry';
import { AdminPage, adminPath, useAdminCrumb } from './_admin';
import {
  decideGuide,
  GUIDE_CREDIT_ID,
  guideCreditEntry,
  setGuideWording,
  undoGuide,
  useGuideState,
  youDidIt,
  type AuditEntry,
} from './_audit-data';
import { useModerationMarks } from './_moderation-data';
import { daysFromToday } from './_vendor-data';
import './AD41-guide-suggestion-review.css';

type Rec = 'approve' | 'edit' | 'reject';
type Pill = { label: string; tone: StatusTone };

type Suggestion = {
  id: string;
  /** Guide · step */
  title: string;
  guide: string;
  step: string;
  /** Queue line: who · role · date */
  who: string;
  contributor: string;
  /** ISO date it was suggested */
  date: string;
  /** The detail's "Suggested by" line */
  suggestedBy: string;
  category: string;
  rec: Rec;
  safety?: boolean;
  stale?: string;
  photo?: string;
  /** Pills in the agent's box */
  checks: Pill[];
  rationale: string;
  current: string;
  proposed: string;
  proposedLabel: string;
  /** Another contributor whose credited text on this step is replaced */
  removesCredit?: string;
  /** Admin Demo's reject reason */
  demoReason: string;
};

const REC_PILL: Record<Rec, Pill> = {
  approve: { label: 'Agent: Approve', tone: 'success' },
  edit: { label: 'Agent: Edit', tone: 'warning' },
  reject: { label: 'Agent: Reject', tone: 'danger' },
};

const REASONS = [
  'Guide changed since you suggested this',
  'Not accurate',
  'Not safe to do yourself',
  'Already covered in another step',
  'Names a brand or product',
];

const SUGGESTIONS: Suggestion[] = [
  {
    id: 'gs-0418',
    title: 'Flush the water heater · step 4',
    guide: 'Flush the water heater',
    step: '4 · drain the tank',
    who: 'Maria G. · homeowner · Nov 7',
    contributor: 'Maria G.',
    date: '2026-11-07',
    suggestedBy: 'Suggested by Maria G. · homeowner, verified home, 3 HouseCue jobs · Nov 7, 2026',
    category: 'Warning wording',
    rec: 'edit',
    safety: true,
    checks: [
      { label: 'Safety: scald risk', tone: 'danger' },
      { label: 'Accuracy: OK', tone: 'success' },
    ],
    rationale:
      'Rationale: correct and safer than the current text. Adds a cool-down time; temperature matches the manufacturer guide. Wording tightened.',
    current: 'Open the drain valve and let the water run until it is clear.',
    proposed: 'Turn the heater off and let the tank cool for at least 2 hours. Open the drain valve slowly — water above 120 °F can scald.',
    proposedLabel: 'Proposed (agent edit of Maria’s suggestion)',
    removesCredit: 'Copperwick Pipe Co.',
    demoReason: 'Not accurate',
  },
  {
    id: 'gs-0421',
    title: 'Replace HVAC filter · step 2',
    guide: 'Replace HVAC filter',
    step: '2 · put the new filter in',
    who: 'Bluequail Air Service · vendor · Nov 8',
    contributor: 'Bluequail Air Service',
    date: '2026-11-08',
    suggestedBy: 'Suggested by Bluequail Air Service · vendor, verified, Phoenix · Nov 8, 2026',
    category: 'Clearer steps',
    rec: 'approve',
    checks: [
      { label: 'Safety: OK', tone: 'success' },
      { label: 'Accuracy: OK', tone: 'success' },
    ],
    rationale: 'Rationale: accurate and adds the airflow direction most homeowners miss. No safety concerns.',
    current: 'Slide the new filter in.',
    proposed: 'Slide the new filter in with the airflow arrow pointing toward the furnace. Write today’s date on the frame.',
    proposedLabel: 'Proposed (Bluequail Air Service’s suggestion)',
    demoReason: 'Already covered in another step',
  },
  {
    id: 'gs-0415',
    title: 'Water heater anode check · step 1',
    guide: 'Water heater anode check',
    step: '1 · find the anode rod',
    who: 'Copperwick Pipe Co. · vendor · Nov 6',
    contributor: 'Copperwick Pipe Co.',
    date: '2026-11-06',
    suggestedBy: 'Suggested by Copperwick Pipe Co. · vendor, verified, Tucson · Nov 6, 2026',
    category: 'Missing step',
    rec: 'approve',
    checks: [
      { label: 'Safety: OK', tone: 'success' },
      { label: 'Accuracy: OK', tone: 'success' },
    ],
    rationale: 'Rationale: adds the shut-off before the rod comes out, which the current step skips. Matches the manufacturer guide.',
    current: 'Find the anode rod on top of the tank.',
    proposed: 'Turn off the heater and the cold-water supply, then find the anode rod on top of the tank.',
    proposedLabel: 'Proposed (Copperwick Pipe Co.’s suggestion)',
    demoReason: 'Already covered in another step',
  },
  {
    id: 'gs-0409',
    title: 'Test GFCI outlets · step 1',
    guide: 'Test GFCI outlets',
    step: '1 · press TEST',
    who: 'Luis P. · homeowner · Nov 4',
    contributor: 'Luis P.',
    date: '2026-11-04',
    suggestedBy: 'Suggested by Luis P. · homeowner, verified home, 1 HouseCue job · Nov 4, 2026',
    category: 'Photo',
    rec: 'approve',
    photo: '1 photo: a lamp plugged into the outlet, TEST button pressed',
    checks: [
      { label: 'Safety: OK', tone: 'success' },
      { label: 'Photo: clear, no faces or addresses', tone: 'success' },
    ],
    rationale: 'Rationale: the lamp tip makes the result easy to see. The photo is clear and shows nothing personal.',
    current: 'Press the TEST button; the outlet should go dead.',
    proposed: 'Plug in a lamp, then press the TEST button; the lamp should go off. Press RESET to turn it back on.',
    proposedLabel: 'Proposed (Luis’s suggestion, with photo)',
    demoReason: 'Already covered in another step',
  },
  {
    id: 'gs-0398',
    title: 'Clean the dryer vent · step 5',
    guide: 'Clean the dryer vent',
    step: '5 · clear the duct',
    who: 'Dana R. · homeowner · Oct 28',
    contributor: 'Dana R.',
    date: '2026-10-28',
    suggestedBy: 'Suggested by Dana R. · homeowner, verified home · Oct 28, 2026',
    category: 'Tool tip',
    rec: 'reject',
    stale: 'Step 5 was rewritten on Nov 12, after this was suggested. Compare with the current text before you decide.',
    checks: [
      { label: 'Safety: duct damage', tone: 'warning' },
      { label: 'Stale', tone: 'neutral' },
    ],
    rationale: 'Rationale: the step was rewritten on Nov 12 and now covers clearing the duct. A leaf blower can tear foil ducts.',
    current: 'Disconnect the duct and clear it with a vent brush from both ends; check the outside flap opens freely.',
    proposed: 'Use a leaf blower from inside to push the lint out of the duct.',
    proposedLabel: 'Proposed (Dana’s suggestion)',
    demoReason: 'Guide changed since you suggested this',
  },
  {
    id: 'gs-0423',
    title: 'Reseal the shower grout · step 3',
    guide: 'Reseal the shower grout',
    step: '3 · seal',
    who: 'Rosa T. · homeowner · Nov 12',
    contributor: 'Rosa T.',
    date: '2026-11-12',
    suggestedBy: 'Suggested by Rosa T. · homeowner, verified home, 2 HouseCue jobs · Nov 12, 2026',
    category: 'Product wording',
    rec: 'edit',
    stale: 'Step 3 changed on Nov 14 (new cure time), after this was suggested. The agent’s edit uses the new text.',
    checks: [
      { label: 'Safety: OK', tone: 'success' },
      { label: 'Accuracy: OK', tone: 'success' },
    ],
    rationale: 'Rationale: correct cure time. Removes the brand name: guides don’t name products.',
    current: 'Let the grout cure for 72 hours, then apply sealer.',
    proposed: 'Let new grout cure for 48 hours before you seal it; check the sealer’s label for its own drying time.',
    proposedLabel: 'Proposed (agent edit of Rosa’s suggestion)',
    demoReason: 'Names a brand or product',
  },
  {
    id: 'gs-0427',
    title: 'Winterize hose bibs · step 2',
    guide: 'Winterize hose bibs',
    step: '2 · drain the line',
    who: 'Ironwood Plumbing · vendor · Nov 14',
    contributor: 'Ironwood Plumbing',
    date: '2026-11-14',
    suggestedBy: 'Suggested by Ironwood Plumbing · vendor, verified, Phoenix · Nov 14, 2026',
    category: 'Missing step',
    rec: 'approve',
    checks: [
      { label: 'Safety: OK', tone: 'success' },
      { label: 'Accuracy: OK', tone: 'success' },
    ],
    rationale: 'Rationale: draining the line is what stops a freeze split; the current step stops at the valve.',
    current: 'Close the shutoff valve inside.',
    proposed: 'Close the indoor shutoff valve, then open the outside tap to drain the line. Leave it open until spring.',
    proposedLabel: 'Proposed (Ironwood Plumbing’s suggestion)',
    demoReason: 'Already covered in another step',
  },
].sort((a, b) => b.date.localeCompare(a.date)) as Suggestion[];

type View = 'pending' | 'published' | 'rejected';

/**
 * AD41 Guide suggestion review — Figma web 299:62676 (J4 Admin, "panel on AD13"; section 299:62668 Community
 * contributions, AW35 / AW36). Review crowd guide suggestions with the Care Library agent's recommendation, then resolve
 * recommendation cluster cases. Nav: Platform, as Figma highlights.
 * Review change (redesign for the ~726px content column): Figma draws a 360px queue of cards beside the open
 * suggestion. Here the queue is a table (suggestion with who · role · date under it, the agent's pill, the flags) and
 * the suggestion opens under its own row with Figma's panel: the agent's recommendation, Current | Proposed side by
 * side, the credit preview, the reject reason and the buttons. Figma's category pill ("Warning wording") moves to the
 * Suggested by line.
 * Review change: Figma counts Pending 7 and draws five; two more (an agent Edit, an agent Approve) fill the queue so
 * the tiles add up (4 · 2 · 1, one safety flag, two stale). The tiles count the pending suggestions, so they go down as
 * you decide; "oldest" is worked out from the dates (Figma: "oldest 6 days", but its oldest card is Oct 28, 21 days
 * before the console's Nov 18).
 * Review change: Figma's queue says "newest first" but isn't in date order; here it is, and the water heater
 * suggestion (Figma's selected card) is open on arrival (or ?suggestion=<id>).
 * Review change: chips Pending · Published · Rejected (Figma: none) so a decided suggestion moves out of the queue and
 * can still be found, with Undo.
 * Review change (actions, Figma draws the buttons only):
 * - Approve edit and publish (Approve and publish when the agent says Approve) publishes the proposed text and says so.
 *   When it replaces another contributor's credited text (GS-0418 replaces Copperwick Pipe Co.'s), the credit is
 *   removed and logged to the System audit log (entry AL-77213); the banner and the row open AD16 on that entry
 *   (?state=guide-credit).
 * - Edit wording opens the proposed text in a field under the diff; Save wording replaces the proposed text (labelled
 *   "Proposed (your edit)"), Cancel keeps it.
 * - Reject needs a reject reason (it starts blank; Admin Demo on the helper menu picks the agent's reason) and moves the
 *   suggestion to Rejected with the reason the contributor sees.
 * - Care Library audit log opens AD16 filtered to Care Library entries (?filter=care-library); Service catalog opens
 *   AD13 (the page Figma puts this panel on) from a link beside the queue label (Figma: the breadcrumb
 *   "Service catalog"; the breadcrumb here is the real path, Admin when opened directly).
 * Review change: a Recommendation clusters card (Figma: the third frame of the section, AD26's RC-0142) lists the open
 * cluster case with its status from the fraud queue and Open fraud case (AD26 ?case=rc-0142).
 * Review change: stale suggestions show a warning that the step changed after they were suggested (Figma: a Stale pill
 * only); a photo suggestion says what the photo shows.
 */
export default function GuideSuggestionReview(_: ScreenProps) {
  const [params] = useSearchParams();
  const crumb = useAdminCrumb('Guide suggestion review');
  const guides = useGuideState();
  const marks = useModerationMarks();
  const asked = params.get('suggestion');
  const [view, setView] = useState<View>(() => {
    const d = asked ? guides.guides[asked] : undefined;
    return d ? d.kind : 'pending';
  });
  const [open, setOpen] = useState<string | null>(SUGGESTIONS.some((s) => s.id === asked) ? asked : 'gs-0418');
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [note, setNote] = useState<{ text: string; audit?: boolean } | null>(null);

  const status = (s: Suggestion): View => guides.guides[s.id]?.kind ?? 'pending';
  const pending = SUGGESTIONS.filter((s) => status(s) === 'pending');
  const inView = SUGGESTIONS.filter((s) => status(s) === view);
  const count = (v: View) => SUGGESTIONS.filter((s) => status(s) === v).length;
  const recs = (r: Rec) => pending.filter((s) => s.rec === r).length;
  const oldest = pending.length ? Math.max(...pending.map((s) => -daysFromToday(s.date))) : 0;
  const proposedText = (s: Suggestion) => guides.wording[s.id] ?? s.proposed;
  const openOne = SUGGESTIONS.find((s) => s.id === open);

  useDemoActions(
    openOne && status(openOne) === 'pending'
      ? [
          {
            label: 'Admin Demo',
            onClick: () => {
              setReasons({ ...reasons, [openOne.id]: openOne.demoReason });
              setReasonError(null);
            },
          },
        ]
      : [],
  );

  const toggle = (id: string) => {
    setOpen(open === id ? null : id);
    setEditing(null);
    setReasonError(null);
  };

  const publish = (s: Suggestion) => {
    const n = SUGGESTIONS.indexOf(s);
    const entries: AuditEntry[] = [
      {
        id: `AL-${77260 + n}`,
        ...youDidIt(),
        action: `Published guide suggestion ${s.id.toUpperCase()}`,
        object: s.title,
        reason: guides.wording[s.id] ? 'Approved with your wording' : `Agent recommended ${s.rec === 'edit' ? 'an edit' : 'approval'}`,
        kinds: ['care-library'],
        tag: { label: 'Care Library', tone: 'info' },
        details: [
          ['Guide', s.guide],
          ['Step', s.step],
          ['Credited to', s.contributor],
          ['New text', proposedText(s)],
        ],
        links: [{ label: `Open suggestion ${s.id.toUpperCase()}`, to: adminPath('AD41', `?suggestion=${s.id}&from=system-audit`) }],
      },
    ];
    if (s.removesCredit) entries.unshift(guideCreditEntry(true));
    decideGuide(s.id, { kind: 'published' }, entries);
    setEditing(null);
    setOpen(null);
    setNote(
      s.removesCredit
        ? {
            text: `Published: step ${s.step.split(' ')[0]} of ${s.guide} now has the new text, with a “Thanks to ${s.contributor}” footnote. ${s.removesCredit}’s credit on this step was removed and logged to the System audit log (${GUIDE_CREDIT_ID}).`,
            audit: true,
          }
        : { text: `Published: step ${s.step.split(' ')[0]} of ${s.guide} now has the new text, with a “Thanks to ${s.contributor}” footnote.` },
    );
  };

  const reject = (s: Suggestion) => {
    const reason = reasons[s.id];
    if (!reason) {
      setReasonError(s.id);
      return;
    }
    decideGuide(s.id, { kind: 'rejected', reason }, [
      {
        id: `AL-${77270 + SUGGESTIONS.indexOf(s)}`,
        ...youDidIt(),
        action: `Rejected guide suggestion ${s.id.toUpperCase()}`,
        object: s.title,
        reason,
        kinds: ['care-library'],
        tag: { label: 'Care Library', tone: 'info' },
        details: [
          ['Guide', s.guide],
          ['Step', s.step],
          ['Suggested by', s.contributor],
        ],
        links: [{ label: `Open suggestion ${s.id.toUpperCase()}`, to: adminPath('AD41', `?suggestion=${s.id}&from=system-audit`) }],
      },
    ]);
    setOpen(null);
    setNote({ text: `Rejected ${s.title}. ${s.contributor} is told why: “${reason}”.` });
  };

  const detail = (s: Suggestion) => {
    const decided = guides.guides[s.id];
    const yourWording = guides.wording[s.id];
    const isEditing = editing?.id === s.id;
    return (
      <div className="hc-ad41-detail__body">
        <div className="hc-ad41-by">
          <p className="hc-small hc-muted">{s.suggestedBy}</p>
          <StatusPill label={s.category} tone="neutral" />
        </div>

        {s.stale && !decided && (
          <Banner tone="warning" title="Guide changed since submitted">
            {s.stale}
          </Banner>
        )}

        <div className="hc-ad41-agent">
          <div className="hc-ad41-agent__head">
            <p className="hc-medium-semibold">Care Library agent recommends: {s.rec === 'approve' ? 'Approve' : s.rec === 'edit' ? 'Edit' : 'Reject'}</p>
            {s.checks.map((c) => (
              <StatusPill key={c.label} label={c.label} tone={c.tone} />
            ))}
          </div>
          <p className="hc-small">{s.rationale}</p>
        </div>

        <div className="hc-ad41-diff">
          <div className="hc-ad41-diff__current">
            <p className="hc-ad41-diff__label">Current</p>
            <p className="hc-medium hc-ad41-struck">{s.current}</p>
          </div>
          <div className="hc-ad41-diff__proposed">
            <p className="hc-ad41-diff__label">{yourWording ? 'Proposed (your edit)' : s.proposedLabel}</p>
            <p className="hc-medium">{proposedText(s)}</p>
          </div>
        </div>
        {s.photo && <p className="hc-small hc-muted">Photo attached · {s.photo}</p>}

        {isEditing && (
          <div className="hc-ad41-edit">
            <Input label="Proposed wording" required type="multiline" value={editing.text} onValueChange={(text) => setEditing({ id: s.id, text })} helper="This is the text that publishes on the step." />
            <div className="hc-support-actions">
              <Button
                size="small"
                disabled={!editing.text.trim()}
                onClick={() => {
                  setGuideWording(s.id, editing.text.trim() === s.proposed ? null : editing.text.trim());
                  setEditing(null);
                  setNote({ text: `Wording saved for ${s.title}. It publishes when you approve.` });
                }}
              >
                Save wording
              </Button>
              <Button size="small" variant="secondary" onClick={() => setEditing(null)}>
                Cancel
              </Button>
            </div>
          </div>
        )}

        <div className="hc-ad41-credit">
          <p className="hc-ad41-credit__label">Credit preview</p>
          <p className="hc-medium">¹ Thanks to {s.contributor}</p>
          {s.removesCredit && (
            <p className="hc-small hc-ad41-credit__warn">
              {decided?.kind === 'published'
                ? `Credit removed: ${s.removesCredit} (logged as ${GUIDE_CREDIT_ID})`
                : `Credit removed on publish: ${s.removesCredit} (their credited text on this step is replaced)`}
            </p>
          )}
        </div>

        {decided ? (
          <div className="hc-ad41-done">
            <p className="hc-small hc-muted">
              {decided.kind === 'published' ? 'Published. The contributor sees it in My contributions.' : `Rejected · reason shown to the contributor: “${decided.reason}”.`}
            </p>
            <div className="hc-support-actions">
              {decided.kind === 'published' && s.removesCredit && (
                <Button size="small" variant="secondary" to={adminPath('AD16', '?state=guide-credit&from=guides')}>
                  View in the System audit log
                </Button>
              )}
              <Button
                size="small"
                variant="secondary"
                onClick={() => {
                  undoGuide(s.id);
                  setView('pending');
                  setOpen(s.id);
                  setNote(null);
                }}
              >
                Undo
              </Button>
            </div>
          </div>
        ) : (
          <>
            <Select
              label="Reject reason (shown to the contributor)" required
              placeholder="Choose a reason"
              options={REASONS.map((r) => ({ value: r, label: r }))}
              value={reasons[s.id] ?? ''}
              onValueChange={(r) => {
                setReasons({ ...reasons, [s.id]: r });
                setReasonError(null);
              }}
              error={reasonError === s.id ? 'Choose a reason to reject' : undefined}
            />
            <div className="hc-support-actions">
              <Button onClick={() => publish(s)}>{s.rec === 'edit' || yourWording ? 'Approve edit and publish' : 'Approve and publish'}</Button>
              <Button variant="secondary" aria-expanded={isEditing} onClick={() => setEditing(isEditing ? null : { id: s.id, text: proposedText(s) })}>
                Edit wording
              </Button>
              <Button variant="destructive" onClick={() => reject(s)}>
                Reject
              </Button>
            </div>
          </>
        )}
      </div>
    );
  };

  const cluster = marks['fraud:rc-0142'];
  const clusterPill: Pill =
    cluster === 'discounted' ? { label: 'Discounted', tone: 'neutral' } : cluster === 'counted' ? { label: 'Counted', tone: 'success' } : { label: 'New', tone: 'info' };

  return (
    <AdminPage
      active="platform"
      breadcrumb={crumb}
      title="Guide suggestion review"
      subtitle="Homeowner and vendor suggestions · Care Library agent checks nightly and recommends · nothing publishes without an admin"
      actions={
        <Button variant="secondary" to={adminPath('AD16', '?filter=care-library&from=guides')}>
          Care Library audit log
        </Button>
      }
    >
      <div className="hc-support__tiles">
        <StatTile label="Pending" value={String(pending.length)} meta={pending.length ? `oldest ${oldest} days` : 'queue clear'} />
        <StatTile label="Agent recommends" value={`${recs('approve')} · ${recs('edit')} · ${recs('reject')}`} meta="approve · edit · reject" />
        <StatTile label="Safety flagged" value={String(pending.filter((s) => s.safety).length)} meta="pushed to on-call admin" />
        <StatTile label="Stale" value={String(pending.filter((s) => s.stale).length)} meta="guide changed since submitted" />
      </div>

      {note && (
        <Banner tone="success" onClose={() => setNote(null)}>
          <span className="hc-ad41-note">
            <span>{note.text}</span>
            {note.audit && (
              <Button size="small" variant="secondary" to={adminPath('AD16', '?state=guide-credit&from=guides')}>
                View in the System audit log
              </Button>
            )}
          </span>
        </Banner>
      )}

      <ChipGroup aria-label="Suggestions">
        <Chip selected={view === 'pending'} onClick={() => setView('pending')}>
          Pending · {count('pending')}
        </Chip>
        <Chip selected={view === 'published'} onClick={() => setView('published')}>
          Published · {count('published')}
        </Chip>
        <Chip selected={view === 'rejected'} onClick={() => setView('rejected')}>
          Rejected · {count('rejected')}
        </Chip>
      </ChipGroup>

      {inView.length === 0 ? (
        <StateBlock
          title={view === 'pending' ? 'No suggestions waiting' : view === 'published' ? 'Nothing published yet' : 'Nothing rejected yet'}
          body={view === 'pending' ? 'New suggestions show up here after the Care Library agent’s nightly check.' : 'Suggestions you decide on this visit show up here.'}
        />
      ) : (
        <section className="hc-ad41-queue" aria-labelledby="hc-ad41-queue-label">
          <div className="hc-ad41-queue__head">
            <p id="hc-ad41-queue-label" className="hc-small hc-muted">
              Queue · newest first
            </p>
            <Button size="small" variant="link" to={adminPath('AD13', '?from=guides')}>
              Open the Service catalog
            </Button>
          </div>
          <div className="hc-support-table-wrap">
            <table className="hc-support-table hc-admin-table hc-ad41-table">
              <thead>
                <tr>
                  <th scope="col">Suggestion</th>
                  <th scope="col">Agent</th>
                  <th scope="col">Flags</th>
                </tr>
              </thead>
              <tbody>
                {inView.map((s) => {
                  const expanded = open === s.id;
                  const flags: Pill[] = [
                    ...(s.safety ? [{ label: 'Safety', tone: 'danger' as StatusTone }] : []),
                    ...(s.stale ? [{ label: 'Stale', tone: 'neutral' as StatusTone }] : []),
                    ...(s.photo ? [{ label: 'Photo', tone: 'info' as StatusTone }] : []),
                  ];
                  return (
                    <Fragment key={s.id}>
                      <tr className={expanded ? 'is-current' : undefined}>
                        <th scope="row">
                          <button
                            type="button"
                            className="hc-support-table__select hc-admin-cell hc-ad41-title"
                            aria-expanded={expanded}
                            aria-controls={`hc-ad41-${s.id}`}
                            onClick={() => toggle(s.id)}
                          >
                            <span>{s.title}</span>
                            <span className="hc-small hc-muted">{s.who}</span>
                          </button>
                        </th>
                        <td className="hc-admin-nowrap">
                          <StatusPill label={REC_PILL[s.rec].label} tone={REC_PILL[s.rec].tone} />
                        </td>
                        <td>
                          <span className="hc-ad41-pills">
                            {flags.length ? flags.map((f) => <StatusPill key={f.label} label={f.label} tone={f.tone} />) : <span className="hc-small hc-muted">None</span>}
                          </span>
                        </td>
                      </tr>
                      {expanded && (
                        <tr id={`hc-ad41-${s.id}`} className="hc-ad41-detail is-current">
                          <td colSpan={3}>{detail(s)}</td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="hc-ad41-queue" aria-labelledby="hc-ad41-clusters">
        <h2 id="hc-ad41-clusters" className="hc-large-bold">
          Recommendation clusters · 1
        </h2>
        <div className="hc-support-table-wrap">
          <table className="hc-support-table hc-admin-table hc-ad41-table">
            <thead>
              <tr>
                <th scope="col">Case</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="hc-visually-hidden">Open</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">
                  <span className="hc-admin-cell">
                    <span>RC-0142 · Saguaro Spark Electric</span>
                    <span className="hc-small hc-muted">6 recommendations in 48 h, 5 from new accounts ·{' '}
                      {cluster === 'discounted' ? 'discounted: never counted toward Reputation' : cluster === 'counted' ? 'counted toward Reputation' : 'not counted toward Reputation until the review closes'}
                    </span>
                  </span>
                </th>
                <td className="hc-admin-nowrap">
                  <StatusPill label={clusterPill.label} tone={clusterPill.tone} />
                </td>
                <td className="hc-admin-nowrap">
                  <Button size="small" variant="secondary" to={adminPath('AD26', '?case=rc-0142&from=guides')}>
                    Open fraud case
                  </Button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </AdminPage>
  );
}
