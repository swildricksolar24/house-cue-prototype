import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { DataTable, TableActionsRow, TableAddButton, type DataTableColumn } from '../../../components/DataTable/DataTable';
import { Icon } from '../../../components/Icon/Icon';
import { StateBlock } from '../../../components/StateBlock/StateBlock';
import { plural } from '../../format';
import { usePrototype } from '../../prototype/PrototypeContext';
import { FormDialog } from '../../shells/EditDialog';
import '../homeowner/_project-page.css';
import { addTemplate, deleteTemplate, nameTaken, up, updateTemplate, useTemplates, type JobTemplate, type TemplateVisit } from './_pro-plan';
import { SectionsCard } from './_pro-sections';
import { afterOf, afterText, ListCard, whenOf, whenText, type ListKind, type ListRow, type ListValues } from './_pro-plan-parts';
import { inProSetup, ProAppMobilePage, ProAppWebPage, ProNotLivePage } from './_pro-signup';
import { useProLink } from './_pro-standing';

/**
 * Review change (the plan both sides share): Job Templates in the pro's Jobs menu (V11 ?view=templates, one with
 * &template=<id>): the steps, get-ready list and work checklist a pro uses on every job of a kind. Saved from a job
 * (_pro-live-job.tsx) or made here, and used on the next one. Changing a template never changes a job that used it.
 */
export function ProTemplatesPage() {
  const [params] = useSearchParams();
  const templates = useTemplates();
  const id = params.get('template');
  const one = templates.find((t) => t.id === id);
  if (inProSetup()) return <ProNotLivePage subPage active="jobs" title="Job Templates" subtitle="Not live yet" emptyTitle="No templates yet" body="Once you go live, you can save the plan and checklist from any job and use them again." />;
  return one ? <TemplatePage key={one.id} t={one} /> : <TemplateList list={templates} />;
}

const EMPTY_START = 'An empty template';
const SUGGESTED = 'HouseCue’s lists for this kind of work';
const nameError = (v: string, except?: string) => (nameTaken(v, except) ? 'You have a template with this name.' : undefined);

function TemplateList({ list }: { list: JobTemplate[] }) {
  const mobile = usePrototype().device === 'mobile';
  const navigate = useNavigate();
  const link = useProLink();
  const [adding, setAdding] = useState(false);
  const open = (t: JobTemplate) => navigate(link('V11', `view=templates&template=${t.id}`));
  const columns: DataTableColumn<JobTemplate>[] = [
    { key: 'name', label: 'Template', rowHeader: true, value: (t) => t.name, render: (t) => <span className="hc-medium-semibold">{t.name}</span> },
    { key: 'steps', label: 'Your Steps', value: (t) => t.steps.length, render: (t) => t.steps.length },
    { key: 'prep', label: 'Get Ready', value: (t) => t.prep.length, render: (t) => t.prep.length },
    { key: 'work', label: 'Work Items', value: (t) => t.work.length, render: (t) => t.work.length },
    { key: 'visits', label: 'Visits', value: (t) => 1 + (t.visits?.length ?? 0), render: (t) => 1 + (t.visits?.length ?? 0) },
    { key: 'sections', label: 'Payment', value: (t) => t.sections?.length ?? 1, render: (t) => (t.sections?.length ? `${t.sections.length} sections` : 'One payment') },
    { key: 'used', label: 'Used', value: (t) => t.used, render: (t) => (t.used ? `${plural(t.used, 'time')} · last ${t.lastUsed}` : 'Not yet') },
  ];
  const add = <TableAddButton label="Add Template" onClick={() => setAdding(true)} compact={mobile} />;
  const body = (
    <>
      {list.length ? (
        <DataTable<JobTemplate>
          id="pro-templates"
          label="templates"
          rows={list}
          rowKey={(t) => t.id}
          onRowClick={open}
          searchText={(t) => [...t.steps, ...t.prep, ...t.work, ...(t.visits ?? [])].map((x) => x.text).join(' ')}
          wrapClassName="hc-pro-table"
          columns={columns}
          actions={add}
          compactTools
          sortButton
        />
      ) : (
        <>
          <TableActionsRow>{add}</TableActionsRow>
          <StateBlock title="No templates yet" body="Save one from a job you’ve planned, or add one here." />
        </>
      )}
      {adding && (
        <FormDialog
          title="Add Template"
          description="The steps, visits, get-ready list, work checklist and payment sections you use for a kind of job."
          fields={[
            { key: 'name', label: 'Template name', missingText: 'Name the template.', validate: (v) => nameError(v), field: { kind: 'text', placeholder: 'e.g. Tankless Water Heater Install' } },
            { key: 'start', label: 'Start from', otherField: false, field: { kind: 'select', options: [SUGGESTED, EMPTY_START, ...list.map((t) => t.name)] } },
          ]}
          values={{ name: '', start: SUGGESTED }}
          submitLabel="Add Template"
          onSave={(v) => (setAdding(false), open(addTemplate(v.name, v.start === EMPTY_START ? 'empty' : (list.find((t) => t.name === v.start) ?? 'suggested'))))}
          onCancel={() => setAdding(false)}
        />
      )}
    </>
  );
  if (mobile)
    return (
      <ProAppMobilePage active="jobs" appTitle="Job Templates" onBack={() => navigate(link('V11'))}>
        {body}
      </ProAppMobilePage>
    );
  return (
    <ProAppWebPage active="jobs" title="Job Templates" subtitle="The plan, get-ready list, checklist and payment sections you use again on the next job like it" breadcrumb={<ConsoleBreadcrumb parent="Jobs" parentTo={link('V11')} current="Job Templates" />}>
      {body}
    </ProAppWebPage>
  );
}

function TemplatePage({ t }: { t: JobTemplate }) {
  const mobile = usePrototype().device === 'mobile';
  const navigate = useNavigate();
  const link = useProLink();
  const [dialog, setDialog] = useState<null | 'rename' | 'copy' | 'delete'>(null);
  const close = () => setDialog(null);
  const back = link('V11', 'view=templates');

  type Item = { id: string; text: string; why?: string; when?: 'before' | 'after' };
  /** One of its lists, each change saved as it's made */
  const card = (kind: ListKind, title: string, intro: string, empty: string, key: 'steps' | 'prep' | 'work', sub: (x: Item) => string | undefined) => {
    const items = t[key] as Item[];
    const save = (next: Item[]) => updateTemplate(t.id, (x) => ({ ...x, [key]: next }));
    const from = (v: ListValues, id: string): Item => ({ id, text: v.text, ...(key === 'prep' ? { why: v.why } : key === 'steps' ? { when: whenOf(v.when) } : {}) });
    const rows: ListRow[] = items.map((x, i) => ({
      id: x.id,
      text: x.text,
      sub: sub(x),
      edit: {
        values: { text: x.text, why: x.why ?? '', ...(x.when ? { when: whenText(x.when) } : {}) },
        onSave: (v) => save(items.map((y) => (y.id === x.id ? from(v, x.id) : y))),
        onRemove: () => save(items.filter((y) => y.id !== x.id)),
        onUp: i ? () => save(up(items, i)) : undefined,
      },
    }));
    return <ListCard title={title} kind={kind} intro={intro} rows={rows} empty={empty} onAdd={(v) => save([...items, from(v, `t-${Date.now()}`)])} />;
  };
  const visits = t.visits ?? [];
  const saveVisits = (next: TemplateVisit[]) => updateTemplate(t.id, (x) => ({ ...x, visits: next.length ? [...next].sort((a, b) => a.after - b.after) : undefined }));
  const body = (
    <div className="hc-proj-stack">
      {card('step', 'Your Steps', 'What you do before the visit and after the work. They go on the homeowner’s plan.', 'No steps yet.', 'steps', (x) => x.when && whenText(x.when))}
      {card('prep', 'What They Should Get Ready', 'The homeowner ticks these off before you come.', 'Nothing for them to do.', 'prep', (x) => x.why || undefined)}
      {card('work', 'Work Checklist', 'What you mark done, and they verify, item by item.', 'No work items yet.', 'work', () => undefined)}
      <ListCard
        title="Visits After the First"
        kind="visit"
        intro="For work that takes more than one trip. The homeowner says yes to each before it’s booked."
        empty="Just the first visit."
        rows={visits.map((v) => ({
          id: v.id,
          text: v.text,
          sub: afterText(v.after),
          icon: <Icon name="calendar" size={20} />,
          edit: { values: { text: v.text, when: afterText(v.after) }, onSave: (x) => saveVisits(visits.map((y) => (y.id === v.id ? { ...y, text: x.text, after: afterOf(x.when) } : y))), onRemove: () => saveVisits(visits.filter((y) => y.id !== v.id)) },
        }))}
        onAdd={(x) => saveVisits([...visits, { id: `t-${Date.now()}`, text: x.text, after: afterOf(x.when) }])}
      />
      <SectionsCard list={t.sections ?? []} items={t.work} intro="How you’d like the homeowner to check and pay for the work. They agree to it on each job." onSave={(sections) => updateTemplate(t.id, (x) => ({ ...x, sections: sections.length ? sections : undefined }))} />
      <p className="hc-small hc-muted">Changes save as you make them. Jobs that already used this template stay as they are.</p>
      {dialog === 'rename' && (
        <FormDialog title="Rename Template" fields={[{ key: 'name', label: 'Template name', missingText: 'Name the template.', validate: (v) => nameError(v, t.id), field: { kind: 'text' } }]} values={{ name: t.name }} onSave={(v) => (updateTemplate(t.id, (x) => ({ ...x, name: v.name.trim() })), close())} onCancel={close} />
      )}
      {dialog === 'copy' && (
        <FormDialog title="Duplicate Template" fields={[{ key: 'name', label: 'Name of the copy', missingText: 'Name the copy.', validate: (v) => nameError(v), field: { kind: 'text' } }]} values={{ name: `${t.name} Copy` }} submitLabel="Duplicate" onSave={(v) => (close(), navigate(link('V11', `view=templates&template=${addTemplate(v.name, t).id}`)))} onCancel={close} />
      )}
      {dialog === 'delete' && <FormDialog title={`Delete ${t.name}?`} description="Jobs that used it keep their plan and checklist. This can’t be undone." fields={[]} values={{}} submitLabel="Delete Template" submitVariant="destructive" onSave={() => (deleteTemplate(t.id), navigate(back, { replace: true }))} onCancel={close} />}
    </div>
  );
  if (mobile)
    return (
      <ProAppMobilePage active="jobs" appTitle="Job Template" onBack={() => navigate(back)} bottom={<BottomActions primaryLabel="Duplicate" onPrimary={() => setDialog('copy')} secondaryLabel="Delete" onSecondary={() => setDialog('delete')} />}>
        <div className="hc-proj-row">
          <h1 className="hc-h4">{t.name}</h1>
          <Button variant="tertiary" size="small" icon="edit" aria-label="Rename template" title="Rename" onClick={() => setDialog('rename')} />
        </div>
        {body}
      </ProAppMobilePage>
    );
  return (
    <ProAppWebPage
      active="jobs"
      title={t.name}
      subtitle={t.used ? `Used ${plural(t.used, 'time')} · last ${t.lastUsed}` : 'Not used yet'}
      breadcrumb={<ConsoleBreadcrumb parent="Job Templates" parentTo={back} current={t.name} />}
      actions={
        <>
          <Button variant="secondary" leadingIcon="edit" onClick={() => setDialog('rename')}>
            Rename
          </Button>
          <Button variant="secondary" onClick={() => setDialog('copy')}>
            Duplicate
          </Button>
          <Button variant="tertiary" className="hc-qv-decline" onClick={() => setDialog('delete')}>
            Delete
          </Button>
        </>
      }
    >
      {body}
    </ProAppWebPage>
  );
}
