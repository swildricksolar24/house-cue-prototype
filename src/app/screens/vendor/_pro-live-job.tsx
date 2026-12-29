import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { Icon } from '../../../components/Icon/Icon';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { openConvoDock } from '../../messages/dockStore';
import { ensureQuoteConvo, PRO } from '../../messages/store';
import { useDemoActions } from '../../prototype/DemoTools';
import { propertyAddressNow } from '../../prototype/homeNickname';
import { usePrototype } from '../../prototype/PrototypeContext';
import { FormDialog } from '../../shells/EditDialog';
import { ActionsColumn, PhoneActions, type ActionRow, type Rail } from '../homeowner/_actions-rail';
import { PageTabs, type PageTab } from '../homeowner/_page-tabs';
import { StickyTitle } from '../homeowner/_sticky-title';
import { projectMoney as money, type Project } from '../homeowner/_project-data';
import { arrive, finish, onTheWay, openAsks, planOf, prepOf, record, waitingChange, type Milestone } from '../homeowner/_project-watch';
import '../homeowner/C79-portfolio-dashboard.css';
import '../homeowner/_project-page.css';
import '../homeowner/_project-agent.css';
import { ScheduleCard, VisitDialog } from '../homeowner/_project-schedule';
import { endVisit, startVisit } from '../homeowner/_visit-actions';
import { canVisit, nextVisit, toCome, visitCount } from '../homeowner/_visits';
import type { LiveRequest } from './_pro-live';
import { AgreedCard, RequestFacts, TopList } from './_pro-live-parts';
import { JobSections } from './_pro-sections';
import { FeedbackCard, JudgeCard, WaitingOnPro, waitingCount, WorkCard, WorkDialogs } from './_pro-live-work';
import { additions, additionsText, applyTemplate, canPlan, canPrep, closeOffer, movePrep, nameTaken, removePrep, removeStep, saveAsTemplate, savePrep, saveStep, templatesFor, tickStep, useTemplates, type JobTemplate } from './_pro-plan';
import { ListCard, ListDialog, RowTools, whenOf, whenText } from './_pro-plan-parts';
import { ProAppMobilePage, ProAppWebPage, ProCard, ProKeyValues } from './_pro-signup';
import { useProLink } from './_pro-standing';

/**
 * Review change (the plan both sides share): the job a won request becomes (V12 ?job=<id>), laid out like the homeowner's
 * project page: tabs, with Actions at the right edge of each. Overview (what's waiting on you, the job, what you agreed),
 * Plan (the homeowner's own plan from your side, your steps on it, and what they should get ready) and Work (the
 * checklist). What the pro adds or changes is on the homeowner's project at once. Save as Template keeps the three lists
 * for the next job of that kind (_pro-plan.ts, _pro-templates.tsx).
 */
type Dialog = null | 'late' | 'visit' | 'change' | 'use' | 'save' | 'step' | { step: string };

/** The homeowner's plan in the pro's words; the pro's own steps as they wrote them */
function proPlan(p: Project): Milestone[] {
  const words: Record<string, Partial<Milestone>> = {
    chosen: { title: 'They chose you', who: 'The homeowner' },
    confirm: { detail: p.selfRun ? undefined : 'Their agent asks you the day before', who: 'You' },
    visit: { title: 'You come and start', who: 'You' },
    back: { who: 'You' },
    work: { who: 'You' },
    fix: { title: 'You go back and fix it', detail: 'HouseCue support steps in if you don’t', who: 'You' },
    check: { title: 'They check it and sign off', detail: undefined, who: 'The homeowner' },
    paid: { detail: 'Before HouseCue’s fee' },
    last: { detail: 'Held 30 days in case something comes back' },
  };
  const sectionWords = (m: Milestone): Partial<Milestone> => (m.key.startsWith('section:') ? { title: m.title.replace('You check', 'They check'), detail: m.detail?.replace('you approve', 'they approve'), who: 'The homeowner' } : {});
  return planOf(p).map((m) => ({ ...m, when: m.when?.replace('you sign off', 'they sign off'), who: 'You', ...(m.key === 'paid' || m.key === 'last' ? { title: `${m.title} to you`, who: 'HouseCue' } : {}), ...(m.title.startsWith('They come back:') ? { title: m.title.replace('They', 'You') } : {}), ...words[m.key], ...sectionWords(m) }));
}

export function LiveJobPage({ r }: { r: LiveRequest }) {
  const mobile = usePrototype().device === 'mobile';
  const navigate = useNavigate();
  const link = useProLink();
  const [params, setParams] = useSearchParams();
  const templates = useTemplates();
  const { p, mine } = r;
  const tab = params.get('tab') ?? 'overview';
  const goTab = (id: string) => setParams((prev) => (prev.set('tab', id), prev), { replace: true });
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toast, setToast] = useState('');
  const close = () => setDialog(null);
  const say = (m: string) => (setToast(m), close());
  const jobs = link('V11');
  const message = () => {
    const { chatId, convoId } = ensureQuoteConvo(PRO, r.ref, p.title, [], { project: p.ref });
    openConvoDock(chatId, convoId, 'pro');
  };

  /* ---- Actions ---- */
  const open = p.phase === 2;
  const working = p.stage === 'in-progress';
  const left = p.scope.filter((s) => !s.proDone).length;
  const waiting = !!waitingChange(p);
  const way = !!p.mine.work?.way;
  // With more than one visit: the one under way or next
  const visit = nextVisit(p);
  const between = working && visit?.status === 'Booked';
  const usable = templates.filter((t) => additionsText(additions(p, t)));
  const main =
    open && way
      ? { label: 'Start Work', icon: 'play' as const, onClick: () => (arrive(p), goTab('work'), say('Started. They can follow along.')) }
      : open && p.visit
        ? { label: 'We’re on the Way', icon: 'service' as const, onClick: () => (onTheWay(p), say('They know you’re on the way.')) }
        : between
          ? { label: 'Start This Visit', icon: 'play' as const, onClick: () => (startVisit(p, visit!), goTab('work'), say('Started. They can follow along.')) }
          : working
          ? { label: 'Finish the Work', icon: 'check' as const, blocked: left ? `${left} left on the checklist` : waiting ? 'Waiting for their OK' : openAsks(p).length ? 'Answer the extra work first' : undefined, onClick: () => (finish(p), say('They’ve been asked to check the work.')) }
          : undefined;
  const rows: ActionRow[] = [
    ...(working && visit?.status === 'On Site' && toCome(p).length > 1 && left > 0 ? [{ label: 'Done for Today', icon: 'check' as const, onClick: () => (endVisit(p, visit), say(`They know you’re back ${toCome(p).find((v) => v.id !== visit.id)!.when}.`)) }] : []),
    ...(canVisit(p) && !way && visit?.status === 'Booked' && !visit.ask ? [{ label: 'Ask for a New Time', icon: 'calendar' as const, onClick: () => setDialog('late') }] : []),
    ...(canVisit(p) && p.visit ? [{ label: 'Add a Visit', icon: 'plus' as const, onClick: () => setDialog('visit') }] : []),
    ...(working ? [{ label: 'Ask for More', icon: 'dollar-sign' as const, blocked: waiting ? 'Waiting' : undefined, onClick: () => setDialog('change') }] : []),
    ...(usable.length ? [{ label: 'Use a Template…', icon: 'checklist' as const, onClick: () => setDialog('use') }] : []),
    { label: 'Save as Template…', icon: 'plus' as const, onClick: () => setDialog('save') },
    { label: 'See Your Quote', icon: 'quote' as const, onClick: () => navigate(link('V10', `request=${r.id}`)) },
  ];
  const rail: Rail = { main, message: { label: 'Message Homeowner', icon: 'chat', onClick: message }, rows, tab, onBlocked: () => goTab('work') };

  // The template that fits, offered once
  const fit = p.mine.plan?.offered || !canPrep(p) ? undefined : templatesFor(p, templates).find((t) => additionsText(additions(p, t)));
  const use = (t: JobTemplate) => {
    const asks = additions(p, t).sections.length > 0;
    const visits = additions(p, t).visits.length > 0;
    applyTemplate(p, t);
    say(`Added from ${t.name}. The homeowner sees it now${asks || visits ? `, and is asked to agree to the ${[visits && 'visits', asks && 'payment sections'].filter(Boolean).join(' and the ')}` : ''}.`);
  };
  const offer = fit && (
    <div className="hc-plan-offer" role="group" aria-label="Your template">
      <div>
        <p className="hc-medium-semibold">Your {fit.name} template fits this job</p>
        <p className="hc-small">It adds {additionsText(additions(p, fit))}.</p>
      </div>
      <Button size="small" onClick={() => use(fit)}>
        Use Template
      </Button>
      <Button size="small" variant="tertiary" onClick={() => closeOffer(p)}>
        Not Now
      </Button>
    </div>
  );

  /* ---- Tabs ---- */
  const overview = (
    <div className="hc-proj-stack">
      <WaitingOnPro p={p} say={say} onSplit={() => goTab('work')} />
      <FeedbackCard p={p} say={say} />
      <ProCard title="The Job">
        <ProKeyValues
          rows={[
            { key: 'Property', value: propertyAddressNow() },
            { key: 'Visit', value: visit ? [visit.when, visitCount(p, visit)].filter(Boolean).join(' · ') : 'Not set yet' },
            { key: 'Price as quoted', value: money(mine.price ?? 0) },
            ...(p.total !== mine.price ? [{ key: 'With approved changes', value: money(p.total) }] : []),
            { key: 'Payment', value: p.stage === 'done' ? 'Signed off' : p.stage === 'disputed' ? 'Frozen until it’s fixed' : p.sections.length ? `In ${p.sections.length} sections, each once they approve it` : 'Held by HouseCue until they sign off' },
            ...(p.money.paidToPro ? [{ key: 'Paid to you so far', value: `${money(p.money.paidToPro)}, after fees` }] : []),
            ...(p.mine.tip ? [{ key: 'Tip', value: money(p.mine.tip) }] : []),
            { key: 'Warranty you gave', value: mine.warranty },
          ]}
        />
        {p.priorities.length > 0 && (
          <div>
            <p className="hc-small hc-muted">What matters most to them</p>
            <TopList priorities={p.priorities} />
          </div>
        )}
      </ProCard>
      <AgreedCard r={r} />
      <ProCard title="What You Quoted">
        <p className="hc-medium">
          Included: {mine.includes.join(', ')}.{mine.excludes.length ? ` Not included: ${mine.excludes.join(', ')}.` : ''}
        </p>
      </ProCard>
      <ProCard title="What They Told You">
        <RequestFacts r={r} booked />
      </ProCard>
    </div>
  );

  const steps = p.mine.plan?.steps ?? [];
  const editStep = typeof dialog === 'object' && dialog ? steps.find((s) => s.id === dialog.step) : undefined;
  const prep = prepOf(p);
  const ticked = p.mine.ready ?? [];
  const seesAccess = way || p.phase >= 3;
  const plan = (
    <div className="hc-proj-stack">
      {offer}
      <ScheduleCard p={p} side="pro" padding="medium" onSay={say} />
      <ProCard
        title="The Plan"
        aside={
          canPlan(p) && (
            <Button variant="secondary" size="small" leadingIcon="plus" onClick={() => setDialog('step')}>
              Add Step
            </Button>
          )
        }
      >
        <p className="hc-small hc-muted">The homeowner has the same plan. Add the steps you take before the visit or after the work.</p>
        <ol className="hc-proj-flow">
          {proPlan(p).map((m) => {
            const own = steps.find((s) => s.id === m.key);
            return (
              <li key={m.key} className={`hc-proj-flow__step hc-proj-flow__step--${m.state}`}>
                <span className="hc-proj-flow__dot" aria-hidden>
                  {m.state === 'done' ? <Icon name="check" size={16} /> : m.state === 'frozen' ? <Icon name="warning" size={16} /> : null}
                </span>
                <div>
                  <p className="hc-medium-semibold">{m.title}</p>
                  <p className="hc-small hc-muted">{[m.who, m.detail].filter(Boolean).join(' · ')}</p>
                  {own && canPlan(p) && (own.done || m.state !== 'done') && (
                    <Button size="small" variant="secondary" onClick={() => tickStep(p, own)} aria-label={`${own.done ? 'Not done yet' : 'Mark done'}: ${own.text}`}>
                      {own.done ? 'Undo' : 'Mark Done'}
                    </Button>
                  )}
                </div>
                <span className="hc-plan-own">
                  <span className="hc-small hc-pa-when">
                    {m.when}
                    {m.was && <s className="hc-muted">{m.was}</s>}
                  </span>
                  {own && canPlan(p) && <RowTools text={own.text} onEdit={() => setDialog({ step: own.id })} onRemove={() => removeStep(p, own)} />}
                </span>
              </li>
            );
          })}
        </ol>
      </ProCard>
      <ListCard
        title="What They Should Get Ready"
        kind="prep"
        intro={canPrep(p) ? 'It’s on the homeowner’s project, and they tick each one off.' : 'What they had to do before you came.'}
        rows={prep.map((x, i) => {
          const done = ticked.includes(x.id);
          return {
            id: x.id,
            text: x.text,
            icon: <Icon name={done ? 'success' : 'clock'} size={20} />,
            sub: [x.why, done ? 'Done by the homeowner' : ''].filter(Boolean).join(' · ') || undefined,
            edit: canPrep(p) ? { values: { text: x.text, why: x.why }, onSave: (v) => savePrep(p, { id: x.id, text: v.text, why: v.why }), onRemove: () => removePrep(p, x), onUp: i ? () => movePrep(p, i) : undefined } : undefined,
          };
        })}
        empty="Nothing for them to do."
        onAdd={canPrep(p) ? (v) => savePrep(p, { text: v.text, why: v.why }) : undefined}
        after={
          <div className="hc-plan-access">
            <p className="hc-small hc-muted">How You Get In</p>
            <p className="hc-medium-semibold">{seesAccess ? (p.mine.access?.how ?? 'They haven’t said. Message them.') : 'You see this once you’re on the way'}</p>
            {seesAccess && p.mine.access?.note && <p className="hc-small">“{p.mine.access.note}”</p>}
          </div>
        }
      />
    </div>
  );

  const work = (
    <div className="hc-proj-stack">
      <WorkCard p={p} />
      <JobSections p={p} say={say} />
      <JudgeCard p={p} />
    </div>
  );

  const tabs: PageTab[] = [
    { id: 'overview', label: 'Overview', count: waitingCount(p) || undefined, content: overview },
    { id: 'plan', label: 'Plan', content: plan },
    { id: 'work', label: 'Work', count: `${p.scope.length - left}/${p.scope.length}`, content: work },
  ];

  useDemoActions([
    ...(open && prep.some((x) => !ticked.includes(x.id)) ? [{ label: 'Homeowner Gets Ready', onClick: () => record(p, { by: 'you', title: 'Got everything ready' }, (s) => ({ ...s, ready: prep.map((x) => x.id) })) }] : []),
  ]);

  const body = (
    <div className="hc-live-job">
      {toast && (
        <Banner tone="success" title={toast} onClose={() => setToast('')}>
          {null}
        </Banner>
      )}
      <PageTabs tabs={tabs} label="Job sections" side={(panel) => <ActionsColumn rail={rail}>{panel}</ActionsColumn>} />
      {dialog === 'change' && <WorkDialogs p={p} dialog={dialog} say={say} onClose={close} />}
      {(dialog === 'late' || dialog === 'visit') && <VisitDialog p={p} side="pro" visit={dialog === 'late' ? visit : undefined} fix={dialog === 'visit' && (p.stage === 'disputed' || p.stage === 'done')} onSay={say} onCancel={close} />}
      {dialog === 'step' && <ListDialog kind="step" afterOnly={!open} note={open ? undefined : 'Work has started, so it goes after the work.'} onSave={(v) => (saveStep(p, { text: v.text, when: whenOf(v.when) }), close())} onCancel={close} />}
      {editStep && <ListDialog kind="step" values={{ text: editStep.text, when: whenText(editStep.when) }} onSave={(v) => (saveStep(p, { id: editStep.id, text: v.text, when: whenOf(v.when) }), close())} onCancel={close} />}
      {dialog === 'use' && <UseTemplateDialog p={p} list={usable} onUse={use} onCancel={close} />}
      {dialog === 'save' && <SaveTemplateDialog p={p} templates={templates} onSaved={(t) => say(`Saved to ${t.name}. It’s in Jobs, Job Templates.`)} onCancel={close} />}
    </div>
  );
  const pill = <StatusPill label={p.status} tone={p.tone} />;
  if (mobile)
    return (
      <ProAppMobilePage active="jobs" appTitle="Job" onBack={() => navigate(jobs)} bottom={<PhoneActions rail={rail} />}>
        <StickyTitle>
          <h1 className="hc-h4">{p.title}</h1>
        </StickyTitle>
        <div>
          {pill} <span className="hc-small hc-muted">{p.ref}</span>
        </div>
        {body}
      </ProAppMobilePage>
    );
  return (
    <ProAppWebPage active="jobs" title={p.title} subtitle={`Project ${p.ref} · from quote ${r.ref}`} breadcrumb={<ConsoleBreadcrumb parent="Jobs" parentTo={jobs} current={p.title} />} actions={pill} stickyTitle>
      {body}
    </ProAppWebPage>
  );
}

/** Which template, and what it would add to this job */
function UseTemplateDialog({ p, list, onUse, onCancel }: { p: Project; list: JobTemplate[]; onUse: (t: JobTemplate) => void; onCancel: () => void }) {
  const first = templatesFor(p, list)[0] ?? list[0];
  const by = (name: string) => list.find((t) => t.name === name) ?? first;
  return (
    <FormDialog
      title="Use a Template"
      description="It only adds what isn’t on this job yet. Nothing you or the homeowner has done changes."
      fields={[
        { key: 'name', label: 'Template', otherField: false, field: { kind: 'select', options: list.map((t) => t.name) } },
        {
          key: 'adds',
          label: 'What it adds',
          optional: true,
          field: {
            kind: 'custom',
            render: (_v, _c, values) => {
              const a = additions(p, by(values.name));
              const part = (title: string, rows: { text: string }[]) =>
                rows.length > 0 && (
                  <div>
                    <p className="hc-small-bold">{title}</p>
                    <ul>
                      {rows.map((x) => (
                        <li key={x.text} className="hc-small">
                          {x.text}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              return (
                <div className="hc-plan-adds" aria-live="polite">
                  {part('Your Steps', a.steps)}
                  {part('What They Should Get Ready', a.prep)}
                  {part('Work Checklist', a.work)}
                  {part('Visits, Once They Agree', a.visits.map((v) => ({ text: `${v.text}, ${v.when}` })))}
                  {part('Sections and Payments, Once They Agree', a.sections.map((s) => ({ text: `${s.name}, ${s.share}%` })))}
                </div>
              );
            },
          },
        },
      ]}
      values={{ name: first.name, adds: '' }}
      submitLabel="Add to This Job"
      onSave={(v) => onUse(by(v.name))}
      onCancel={onCancel}
    />
  );
}

const NEW = 'A new template';
/** This job's three lists, as a new template or over one you have */
function SaveTemplateDialog({ p, templates, onSaved, onCancel }: { p: Project; templates: JobTemplate[]; onSaved: (t: JobTemplate) => void; onCancel: () => void }) {
  const steps = p.mine.plan?.steps?.length ?? 0;
  return (
    <FormDialog
      title="Save as Template"
      description={`Keeps this job’s ${steps ? `${steps === 1 ? 'step' : `${steps} steps`}, ` : ''}get-ready list, work checklist, extra visits and payment sections for the next one like it. Nothing about the homeowner is saved.`}
      fields={[
        ...(templates.length ? [{ key: 'to', label: 'Save to', otherField: false as const, field: { kind: 'select' as const, options: [NEW, ...templates.map((t) => t.name)] }, helper: 'Picking one you have replaces its lists.' }] : []),
        { key: 'name', label: 'Template name', showIf: (v) => (v.to ?? NEW) === NEW, missingText: 'Name the template.', validate: (v) => (nameTaken(v) ? 'You have a template with this name. Pick it above to replace its lists, or use another name.' : undefined), field: { kind: 'text', placeholder: 'e.g. Water Heater Flush' } },
      ]}
      values={{ to: NEW, name: '' }}
      submitLabel="Save Template"
      onSave={(v) => {
        const old = (v.to ?? NEW) === NEW ? undefined : templates.find((t) => t.name === v.to);
        onSaved(saveAsTemplate(p, old ? { id: old.id } : { name: v.name }));
      }}
      onCancel={onCancel}
    />
  );
}
