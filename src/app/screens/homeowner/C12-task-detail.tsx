import { useState, type ReactNode } from 'react';
import { ConsoleBreadcrumb } from '../../../components/ConsoleBreadcrumb/ConsoleBreadcrumb';
import { useSearchParams } from 'react-router-dom';
import { Banner } from '../../../components/Banner/Banner';
import { BottomActions } from '../../../components/BottomActions/BottomActions';
import { Button } from '../../../components/Button/Button';
import { DetailRow } from '../../../components/DetailRow/DetailRow';
import { Icon } from '../../../components/Icon/Icon';
import { Input } from '../../../components/Input/Input';
import { Radio } from '../../../components/Radio/Radio';
import { StatusPill } from '../../../components/StatusPill/StatusPill';
import { homeItems } from '../../data/sample';
import { useFlow } from '../../prototype/flow';
import { newHomeowner, shortName, useNewUser } from '../../prototype/newUser';
import { usePrototype } from '../../prototype/PrototypeContext';
import { DialogClose } from '../../shells/DialogClose';
import { MobileShell } from '../../shells/MobileShell';
import { WebShell } from '../../shells/WebShell';
import type { ScreenProps } from '../registry';
import { findPlanTask } from './_saved-tasks';
import { jobIconKind, TaskIcon } from './_task-icon';
import { taskOrigin } from './_finding-pros';
import { Card } from '../../../components/Card/Card';
import './C12-task-detail.css';

/**
 * C12 Task detail — one screen, three journey variants:
 * - "Task detail" (J1 Home record step 2): Figma mobile 216:15078, web 216:16677
 * - "Guide step with footnote credit" (Community contributions step 4): mobile 300:32261, web 300:33124
 * - "Suggest a change (sheet)" (Community contributions step 5): mobile sheet 300:32329, web dialog 300:33277
 */

const TITLE = 'Replace HVAC filter';
const SAFETY = 'Turn the system off at the thermostat before you open the filter door.';

type GuideStep = { text: string; fn?: { mark: string; credit: string } };

const guideSteps: GuideStep[] = [
  { text: 'Turn the system off at the thermostat.' },
  {
    text: 'Open the filter door by the return vent in the hallway. Press the door in before turning the latch; it sticks on older units.',
    fn: { mark: '¹', credit: 'Thanks to Marty M.' },
  },
  { text: 'Note the airflow arrow, then slide the old filter out.' },
  {
    text: 'Slide in the new 16×25×1 filter with the arrow pointing toward the unit, and close the door.',
    fn: { mark: '²', credit: 'Thanks to Zephyrline HVAC' },
  },
  { text: 'Turn the system back on and mark the task done.' },
];

const changeTypes = ['Change the text', 'Add a warning', 'Add a tip', 'Add a photo'];

export default function TaskDetail({ variant }: ScreenProps) {
  if (variant === 'Guide step with footnote credit') return <Guide />;
  if (variant === 'Suggest a change (sheet)') return <Guide withSuggest />;
  return <Task />;
}

const safety = (
  <Banner tone="warning" title="Safety first">
    {SAFETY}
  </Banner>
);

function copyPart(name: string) {
  try {
    void navigator.clipboard?.writeText(name);
  } catch {
    /* clipboard unavailable */
  }
}

/* ---------- Task detail ---------- */

/**
 * Review change: the page shows the task you opened on Plan (C11 passes ?task=<id>; default the HVAC filter, as in
 * Figma): its title, kind (DIY / Pro / Check-up, Overdue), item, due date, time, cost, part, steps and safety note
 * (data/sample.ts planTaskDetails). The main action follows the kind: DIY → Mark done, Pro → Hire a pro (C13),
 * Check-up → Start check-up (C61 for that task). Mark done returns to Plan with ?done=<id>.
 */
function Task() {
  const { device } = usePrototype();
  const flow = useFlow();
  const [params] = useSearchParams();
  // Review change: a saved item's task (_saved-tasks.ts) opens too
  const id = findPlanTask(params.get('task')) ? params.get('task')! : 'hvac-filter';
  const t = findPlanTask(id)!;
  // Review change: the new homeowner (New homeowner on the shortcuts panel) has added no items
  const fresh = useNewUser() === 'homeowner';
  // Review change: opened from the Home's Due soon list (?from=home): Home / <task> breadcrumb and Home in the nav
  // Review change: where the task was opened from (Plan, Home or an item's page), for the breadcrumb and passed on
  const origin = taskOrigin(params);
  // Review change: the DIY coach walks through this task
  // Review change: a task with some risk (electrical: outlets, switches, light fixtures, thermostats) asks for the DIY
  // safety acknowledgment (C92) before the coach
  const checkFirst = /electrical|outlet|gfci|switch|light fixture|thermostat/i.test(`${t.item} ${t.title}`);
  const doItMyself = () => (checkFirst ? flow.go('C92', `?task=${id}${origin.carry}`) : flow.go('C26', `?task=${id}`));
  // Review change: Hire a pro opens a New job filled in from this task (was the Request quotes journey's sample AC request)
  const hirePro = () => flow.go('C13', `?task=${id}${origin.carry}`);
  const markDone = () => flow.go('C11', `?done=${id}`);
  const startCheckUp = () => flow.go('C61', `?task=${id}`);

  // Main action by kind, then the others
  const actions: { label: string; onClick: () => void }[] =
    t.kind === 'Pro'
      ? [{ label: 'Hire a pro', onClick: hirePro }, { label: 'Mark done', onClick: markDone }, { label: 'Do it myself', onClick: doItMyself }]
      : t.kind === 'Check-up'
        ? [{ label: 'Start check-up', onClick: startCheckUp }, { label: 'Mark done', onClick: markDone }, { label: 'Hire a pro', onClick: hirePro }]
        : [{ label: 'Mark done', onClick: markDone }, { label: 'Do it myself', onClick: doItMyself }, { label: 'Hire a pro', onClick: hirePro }];
  const [main, ...others] = actions;

  const pills = (
    <>
      <StatusPill label={t.kind} tone={t.kind === 'Check-up' ? 'success' : 'info'} />
      {t.overdue && <StatusPill label="Overdue" tone="danger" />}
    </>
  );
  // "Refrigerator · LG LRMVS3006S" → the name (card title on web) and the model
  const [itemName, ...modelParts] = t.item.split(' · ');
  const itemModel = modelParts.join(' · ');
  // Review change: the Model row shows the item's own icon (a dryer for the dryer, a fridge for the fridge), as on
  // Systems and appliances; anything not on that list is matched by its name (Electrical → an outlet)
  const itemIcon = homeItems.find((i) => i.name.toLowerCase() === itemName.toLowerCase())?.icon ?? jobIconKind(itemName);
  // "About" when it's a description, not a model (e.g. "concrete tile, 14 years old", "6 GFCI outlets…")
  // Review change: the new homeowner hasn't added this item, so the row reads "Model | Not added" (was the demo
  // homeowner's model or description, e.g. "Model | Trane XR14"); the card keeps the item type as its title
  // Review change: a saved item's task (id "<item id>~<task>", _saved-tasks.ts) shows the model that was entered
  const savedTask = id.includes('~');
  const modelRow = fresh && !savedTask ? (
    <DetailRow icon={<TaskIcon kind={itemIcon} />} label="Model" value="Not added" />
  ) : (
    // Review change: a room's material upkeep (id "room-<room>~<task>", _material-tasks.ts) shows the material, e.g. Tub and Shower · Tile
    itemModel && <DetailRow icon={<TaskIcon kind={itemIcon} />} label={id.startsWith('room-') ? 'Material' : /^[A-Z]/.test(itemModel) ? 'Model' : 'About'} value={itemModel} />
  );
  // Need a part? card, on web and mobile
  const partCard = (extraClass?: string) =>
    t.part && (
      <Card className={['hc-c12-card hc-c12-card--part', extraClass].filter(Boolean).join(' ')} padding="large" gap={3}>
        <h2 className="hc-large-bold">Need a part?</h2>
        <p className="hc-medium hc-muted">
          {t.part.name} · {t.part.price} from our parts partner. HouseCue may earn a commission.
        </p>
        {/* Review change: the two buttons side by side (were stacked) */}
        <div className="hc-c12-part-actions">
          <Button>Buy from partner ↗</Button>
          <Button variant="secondary" onClick={() => copyPart(t.part!.name)}>
            Copy part number
          </Button>
        </div>
      </Card>
    );
  const safetyNote = (
    <Banner tone="warning" title="Safety first">
      {t.safety}
    </Banner>
  );

  if (device === 'mobile') {
    return (
      <MobileShell
        header={{ title: 'Task' }}
        // Review change: no "Reschedule or skip" link under the main button
        bottom={<BottomActions primaryLabel={main.label} onPrimary={main.onClick} />}
      >
        <h1 className="hc-h3">{t.title}</h1>
        <div className="hc-c12-row">
          {pills}
          {/* Review change: an overdue task reads "Overdue since Nov 1 · …" (was "Due Overdue since Nov 1 · …") */}
          <p className="hc-small hc-muted">{/^Overdue/.test(t.due) ? t.due : `Due ${t.due}`}</p>
        </div>
        {/* Review change: as on web, a card titled with the item's name, with an icon on each row (was untitled rows, with
            an Item row) */}
        <Card className="hc-c12-card hc-c12-card--rows hc-c12-card--mobile" padding="large" gap={3} aria-labelledby="hc-c12-details-title">
          <h2 id="hc-c12-details-title" className="hc-large-bold">
            {itemName}
          </h2>
          {modelRow}
          <DetailRow icon={<Icon name="clock" size={20} />} label="Time" value={t.time} />
          <DetailRow icon={<Icon name="dollar-sign" size={20} />} label="Cost" value={t.cost} className="hc-c12-last-row" />
        </Card>
        {/* Review change: Steps is a card, like the item details card above it (was a plain section) */}
        <Card className="hc-c12-card hc-c12-card--mobile hc-c12-steps" padding="large" gap={3} aria-labelledby="hc-c12-steps-title">
          <h2 id="hc-c12-steps-title" className="hc-large-bold">
            Steps
          </h2>
          <ol className="hc-c12-steps__list">
            {t.steps.map((s) => (
              <li key={s} className="hc-medium">
                {s}
              </li>
            ))}
          </ol>
          {/* Review change: Safety first sits inside the Steps section, under the steps (was below it) */}
          {safetyNote}
        </Card>
        {/* Review change: the part is the Need a part? card, as on web, after Steps (was a Part row in the details card
            with a greyed-out Buy link) */}
        {partCard('hc-c12-card--mobile')}
        <div className="hc-c12-pair">
          {others.map((a) => (
            <Button key={a.label} variant="secondary" onClick={a.onClick}>
              {a.label}
            </Button>
          ))}
        </div>
      </MobileShell>
    );
  }

  return (
    <WebShell nav={origin.nav}>
      <div className="hc-c12-web">
        {/* Review change: the breadcrumb follows where the task was opened from: Plan, Home, or Home / … / <item> */}
        <ConsoleBreadcrumb parent={origin.parent} parentTo={origin.parentTo} trail={origin.trail} current={t.title} />
        <div className="hc-c12-web__title">
          <h1 className="hc-h2">{t.title}</h1>
          {pills}
        </div>
        <div className="hc-c12-web__cols">
          <div className="hc-c12-web__main">
            {/* Review change: the details card (Item, Due, Time, Cost) is first, then Steps, then Need a part? (the
                details card was in the right column) */}
            {/* Review change: the item's name is the card's title (e.g. Refrigerator), its model is a row, and each row
                has an icon (was an Item row with no title) */}
            <Card className="hc-c12-card hc-c12-card--rows" padding="large" gap={3} aria-labelledby="hc-c12-details-title">
              <h2 id="hc-c12-details-title" className="hc-large-bold">
                {itemName}
              </h2>
              {modelRow}
              <DetailRow icon={<Icon name="calendar" size={20} />} label="Due" value={t.due} />
              <DetailRow icon={<Icon name="clock" size={20} />} label="Time" value={t.time} />
              <DetailRow icon={<Icon name="dollar-sign" size={20} />} label="Cost" value={t.cost} className="hc-c12-last-row" />
            </Card>
            <Card className="hc-c12-card" padding="large" gap={3}>
              <h2 className="hc-large-bold">Steps</h2>
              {t.steps.map((s, i) => (
                <p key={s} className="hc-medium">
                  {i + 1}. {s}
                </p>
              ))}
              {/* Review change: Safety first sits inside the Steps card, under the steps (was its own box below it) */}
              {safetyNote}
            </Card>
            {partCard()}
            {/* Review change: the action buttons sit under the last card, at the right, at their own widths, the main
                one last (were full-width buttons in a card in a right column, with Reschedule · Skip this time links) */}
            <div className="hc-c12-web__actions">
              {others.map((a) => (
                <Button key={a.label} variant="secondary" onClick={a.onClick}>
                  {a.label}
                </Button>
              ))}
              <Button onClick={main.onClick}>{main.label}</Button>
            </div>
          </div>
        </div>
      </div>
    </WebShell>
  );
}

/* ---------- Community guide (step with footnote credit) + Suggest a change ---------- */

function Guide({ withSuggest = false }: { withSuggest?: boolean }) {
  const { device } = usePrototype();
  const flow = useFlow();
  /** Mobile shows one step at a time; Figma draws step 2 */
  const [index, setIndex] = useState(1);
  const step = guideSteps[index];
  const fresh = useNewUser() === 'homeowner';
  // Guide: "Suggest a change" opens the sheet (next journey step). Sheet: Cancel / scrim go back to the guide.
  const suggest = withSuggest ? undefined : flow.goNext;

  const sheet = withSuggest && <SuggestChange device={device} onSend={flow.goNext} onCancel={flow.goBack} />;

  if (device === 'mobile') {
    return (
      <MobileShell
        className="hc-c12-host"
        header={{ title: 'Guide' }}
        bottom={
          <BottomActions
            primaryLabel="Next step"
            onPrimary={() => setIndex((i) => Math.min(i + 1, guideSteps.length - 1))}
            secondaryLabel="Previous step"
            onSecondary={() => setIndex((i) => Math.max(i - 1, 0))}
          />
        }
      >
        <h1 className="hc-h3">{TITLE}</h1>
        <div className="hc-c12-row">
          <StatusPill label="Community-improved" tone="info" />
          <p className="hc-small hc-muted">
            Step {index + 1} of {guideSteps.length}
          </p>
        </div>
        <div className="hc-c12-step">
          <p className="hc-c12-step__text">
            {step.text}
            {step.fn && <span className="hc-c12-fn"> {step.fn.mark}</span>}
          </p>
          {step.fn && (
            <div className="hc-c12-footnotes">
              <p className="hc-small hc-muted">
                {step.fn.mark} {step.fn.credit}
              </p>
            </div>
          )}
          <Button variant="link" onClick={suggest}>
            Suggest a change
          </Button>
        </div>
        {safety}
        <p className="hc-small hc-muted">Community edits are checked by the Care Library agent and approved by HouseCue before they appear.</p>
        {sheet}
      </MobileShell>
    );
  }

  return (
    <WebShell nav="plan" className="hc-c12-host">
      <div className="hc-c12-web">
        <div className="hc-c12-web__title">
          <h1 className="hc-h2">{TITLE}</h1>
          <StatusPill label="DIY" tone="info" />
          <StatusPill label="Community-improved" tone="info" />
        </div>
        <div className="hc-c12-web__cols">
          <div className="hc-c12-web__main">
            <Card className="hc-c12-card" padding="large" gap={3}>
              <h2 className="hc-large-bold">Steps</h2>
              {guideSteps.map((s, i) => (
                <div key={i} className={['hc-c12-gstep', i === 1 && 'hc-c12-gstep--active'].filter(Boolean).join(' ')}>
                  <p className="hc-medium">
                    {i + 1}. {s.text}
                    {s.fn && <span className="hc-c12-fn"> {s.fn.mark}</span>}
                  </p>
                  <Button variant="link" size="small" onClick={suggest}>
                    Suggest a change
                  </Button>
                </div>
              ))}
              <div className="hc-c12-web-footnotes">
                {guideSteps
                  .filter((s) => s.fn)
                  .map((s) => (
                    <p key={s.fn!.mark} className="hc-small hc-muted">
                      {s.fn!.mark} {s.fn!.credit}
                    </p>
                  ))}
              </div>
            </Card>
            {safety}
          </div>
          <aside className="hc-c12-web__side">
            <Card className="hc-c12-card hc-c12-card--rows" padding="large" gap={3}>
              {/* Review change: for the new homeowner the Item row reads "AC / heat pump" (was "AC / heat pump · Trane
                  XR14", the demo homeowner's unit). The step footnotes' credits are other members' and stay. */}
              <DetailRow label="Item" value={fresh ? 'AC / Heat Pump' : 'AC / Heat Pump · Trane XR14'} />
              <DetailRow label="Time" value="About 15 minutes" />
              <DetailRow label="Cost" value="$12–$25 for the filter" />
            </Card>
            <Card className="hc-c12-card" padding="large" gap={3}>
              <h2 className="hc-large-bold">Community-improved</h2>
              <p className="hc-medium hc-muted">
                3 accepted edits from homeowners and pros. Hover any step and choose Suggest a change; the Care Library agent checks it and
                HouseCue approves before it appears.
              </p>
            </Card>
          </aside>
        </div>
      </div>
      {sheet}
    </WebShell>
  );
}

function SuggestChange({ device, onSend, onCancel }: { device: 'mobile' | 'web'; onSend: () => void; onCancel: () => void }) {
  const [type, setType] = useState(changeTypes[0]);
  const [text, setText] = useState('Filters by the return vent can be 1 or 4 inches thick; check the old one before you buy.');
  const web = device === 'web';
  const creditName = useNewUser() === 'homeowner' ? shortName(newHomeowner()) : 'Marty M.';

  const body: ReactNode = (
    <>
      <h2 className="hc-h4" id="hc-c12-suggest-title">
        Suggest a change to step 2
      </h2>
      <p className="hc-small hc-muted">
        {web
          ? '“Open the filter door by the return vent in the hallway. Press the door in before turning the latch…”'
          : '“Open the filter door by the return vent in the hallway…”'}
      </p>
      <div className={['hc-c12-radios', web && 'hc-c12-radios--row'].filter(Boolean).join(' ')} role="radiogroup" aria-label="Type of change">
        {changeTypes.map((t) => (
          <Radio key={t} name="hc-c12-change" label={t} checked={type === t} onChange={() => setType(t)} />
        ))}
      </div>
      <Input label="Your change" type="multiline" value={text} onValueChange={setText} />
      <p className="hc-small hc-muted">
        {/* Review change: the new homeowner is thanked by their own name, "Lorraine B." (was "Marty M.", the demo
            homeowner) */}
        {`If approved, a footnote on this step thanks you as “${creditName}” If the step text changes later, your name comes off.`}
        {web && ' You can follow it in My contributions.'}
      </p>
    </>
  );

  if (web) {
    return (
      <div className="hc-c12-dialog-layer">
        <div className="hc-c12-dialog" role="dialog" aria-modal="true" aria-labelledby="hc-c12-suggest-title">
          <DialogClose onClick={onCancel} />
          {body}
          <div className="hc-c12-dialog__actions">
            <Button variant="tertiary" onClick={onCancel}>
              Cancel
            </Button>
            <Button onClick={onSend}>Send for review</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="hc-c12-overlay">
      <button type="button" className="hc-c12-scrim" aria-label="Close" onClick={onCancel} />
      <div className="hc-c12-sheet" role="dialog" aria-modal="true" aria-labelledby="hc-c12-suggest-title">
        <button type="button" className="hc-c12-grabber" aria-label="Close" onClick={onCancel} />
        <DialogClose onClick={onCancel} />
        {body}
        <Button size="large" fullWidth onClick={onSend}>
          Send for review
        </Button>
        <Button variant="tertiary" fullWidth onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
