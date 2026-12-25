import { Fragment, createContext, useContext, useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../components/Button/Button';
import { Icon } from '../../components/Icon/Icon';
import { Input, RequiredMark } from '../../components/Input/Input';
import { Select } from '../../components/Select/Select';
import { DatePicker } from '../../components/DatePicker/DatePicker';
import { usePrototype } from '../prototype/PrototypeContext';
import { titleCase } from '../format';
import { DialogClose } from './DialogClose';
import './EditDialog.css';

/** Form controls the dialog focuses (a drop zone's hidden file input isn't one) */
const FIELD_SELECTOR = 'input:not([type=file]), select, textarea';

type EditField =
  | { kind: 'select'; options: string[] }
  /** Review change: a day from the HC/Date Picker calendar; its value is YYYY-MM-DD */
  | { kind: 'date'; placeholder?: string }
  | { kind: 'text' | 'number' | 'email' | 'password'; placeholder?: string }
  /** Review change: a control the screen draws itself (e.g. the repeat picker), given its value, a setter and the form so far */
  | { kind: 'custom'; render: (value: string, onChange: (v: string) => void, values: Record<string, string>, error?: string, set?: (key: string, v: string) => void, /** To one of the form's steps (0 first) */ go?: (step: number) => void) => ReactNode };

export type FormDialogField = {
  key: string;
  label: string;
  field: EditField;
  /** Optional fields may be left empty; required ones show "Enter a value." / "Choose an option." Review change: every
   * required one gets a red asterisk after its label, in a dialog with one field too (a `custom` field shows its own, or
   * its section does); optional ones are no longer labelled "(optional)" */
  optional?: boolean | ((values: Record<string, string>) => boolean);
  /** Review change: what to say when a required field is left empty (default: Enter a value. / Choose an option.) */
  missingText?: string;
  /** Extra check on a filled-in value; return the error message, or nothing when it's fine */
  validate?: (value: string) => string | undefined;
  /** Review change: show the field only when this returns true for the values so far (hidden fields aren't checked or saved) */
  showIf?: (values: Record<string, string>) => boolean;
  /** Review change: a drop-down with an Other option gets a field under it, shown when Other is picked, for what it is
   * (saved as the field's value). false where the form asks for it itself (Add a room, Add Appliance). */
  otherField?: false;
  /** Review change: a line under the field (e.g. an Explainer mode snippet, shells/Explainer.tsx) */
  helper?: string;
  /** Review change: which of the dialog's `sections` it goes in (none: above them, full width) */
  section?: string;
};

/** Review change: the drop-downs that get the Other field */
const hasOther = (f: FormDialogField) => f.field.kind === 'select' && f.otherField !== false && f.field.options.includes('Other');
const otherKey = (key: string) => `${key}__other`;
/** A value that isn't one of the options (saved from the Other field before) opens as Other with that text */
const withOther = (fields: FormDialogField[], values: Record<string, string>) => {
  const out = { ...values };
  for (const f of fields)
    if (hasOther(f) && f.field.kind === 'select' && out[f.key] && !f.field.options.includes(out[f.key])) {
      out[otherKey(f.key)] = out[f.key];
      out[f.key] = 'Other';
    }
  return out;
};

type FormDialogProps = {
  /** Dialog title, e.g. "Add a room" */
  title: string;
  /** Optional line under the title */
  description?: string;
  fields: FormDialogField[];
  /** Review change: shown next to the title, e.g. a warranty's Active / Expired pill */
  titleAside?: ReactNode;
  /** Starting values by field key */
  values: Record<string, string>;
  /** Primary button label (default "Save") */
  submitLabel?: string;
  /** "destructive" for removals (Disconnect); default primary */
  submitVariant?: 'primary' | 'destructive';
  /** Extra content between the title and the fields (e.g. what connecting shares) */
  children?: ReactNode;
  /** Content after the fields, before the buttons */
  after?: ReactNode;
  /** Whether Save counts as an edit for the setup step's Save (default true; false when another dialog follows) */
  countsAsEdit?: boolean;
  /** Label of the secondary button (default "Cancel"); `null` hides it (e.g. a "Done" result dialog) */
  cancelLabel?: string | null;
  /** Shows a spinner on Save and ignores it while true (e.g. "Preparing…") */
  busy?: boolean;
  /** Extra check before saving (e.g. a file was chosen); return false to keep the dialog open */
  beforeSave?: () => boolean;
  /** Web width: default 440px; "wide" 600px for longer forms (e.g. a person with permissions); "xwide" 880px (sections side by side) */
  width?: 'default' | 'wide' | 'xwide';
  /** Review change: headed groups of fields (FormDialogField.section), side by side on the web, one after the other on a phone */
  sections?: { id: string; title: string; /** Its one question has no label of its own and must be answered: a red asterisk after the title */ required?: (values: Record<string, string>) => boolean; /** Review change (cards): a line under its title, from the values so far */ hint?: string | ((values: Record<string, string>) => string | undefined) }[];
  /** Review change: "cards": each section in its own card, one under another, each with its title and hint; a section
   *  with nothing showing is left out (e.g. Add Task: What, Who and Where, Linked To, When, More) */
  sectionsLayout?: 'columns' | 'cards';
  /** Review change (Request Quotes): a long form in steps, named at the top: each shows its own `sections`. Continue checks
   *  the step and goes on, Back (or a finished step's name) goes back with everything kept, and the last step saves.
   *  `onStep`: changes to the values on the way forward to a step (e.g. what an answer suggests) */
  steps?: { title: string; sections: string[] }[];
  onStep?: (step: number, values: Record<string, string>) => Record<string, string>;
  /** An extra button at the start of the button row, e.g. a red "Remove Lorraine" (review change) */
  extraAction?: { label: string; /** Given what's in the form now (Save Draft) */ onClick: (values: Record<string, string>) => void; variant?: 'destructive' | 'secondary' };
  /** Review change: a line at the start of the button row saying what will be saved, from the current values (e.g. Add
   *  Task's "Task · Due Mon, Nov 23 · Every month · High priority") */
  summary?: (values: Record<string, string>, step: number) => ReactNode;
  /** Review change: round Previous and Next arrows on either side of the dialog, halfway down (e.g. moving through
   *  documents); ← and → do the same when focus isn't in a field */
  sides?: { onPrev: () => void; onNext: () => void; prevLabel: string; nextLabel: string };
  onSave: (values: Record<string, string>) => void;
  onCancel: () => void;
};

/**
 * Review change: a dialog for editing or adding on the setup steps. One or more fields, Cancel and Save.
 * Web: a centred dialog over a dimmed page. Mobile: a bottom sheet inside the phone frame.
 * Enter saves, Esc or a click outside cancels, focus starts in the first field and goes back to the button that opened
 * it, Tab stays inside. Required fields left empty get their error message and keep the dialog open.
 * Its Save counts as an edit for the setup step's own Save (data-setup-edit, see SetupFlow).
 * Used by EditDialog (one field: C42 Agent preferences, C35 Household), C63 Rooms' Add a room and C46 Connected devices'
 * Connect / Sign in again / Disconnect (no fields or one; Disconnect uses a destructive Save). With no fields, focus starts
 * on Cancel.
 */
/** Review change: where a pop-up opened from inside another pop-up goes: a spot next to the outer one (not inside its
 * form, which would nest one form in another), so it shows on top of it */
const DialogHost = createContext<HTMLElement | null>(null);

/** Review change: a field can be optional depending on the others (a follow-up needs its project) */
const isOptional = (f: FormDialogField, values: Record<string, string>) => (typeof f.optional === 'function' ? f.optional(values) : !!f.optional);

export function FormDialog({ title, description, titleAside, fields, values, submitLabel = 'Save', submitVariant = 'primary', children, after, countsAsEdit = true, cancelLabel = 'Cancel', busy = false, beforeSave, width = 'default', sections, sectionsLayout = 'columns', steps, onStep, extraAction, summary, sides, onSave, onCancel }: FormDialogProps) {
  const root = useRef<HTMLDivElement>(null);
  const { device } = usePrototype();
  const [draft, setDraft] = useState<Record<string, string>>(() => withOther(fields, values));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const panel = useRef<HTMLFormElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    opener.current = document.activeElement as HTMLElement | null;
    // No scrolling: on the phone the sheet is still sliding up, and following it moved the whole page (review change)
    panel.current?.querySelector<HTMLElement>(`${FIELD_SELECTOR}, .hc-edit-dialog__actions button`)?.focus({ preventScroll: true });
    return () => opener.current?.focus({ preventScroll: true });
  }, []);

  const shown = fields.filter((f) => !f.showIf || f.showIf(draft));

  // Steps: which one shows, and where a field is
  const [step, setStep] = useState(0);
  const lastStep = !steps || step === steps.length - 1;
  const stepOf = (f?: FormDialogField) => Math.max(0, steps?.findIndex((s) => !!f?.section && s.sections.includes(f.section)) ?? 0);
  const inStep = steps ? sections?.filter((s) => steps[step].sections.includes(s.id)) : sections;
  const focusError = () => panel.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  const landed = useRef(step);
  const failed = useRef(false);
  useEffect(() => {
    if (landed.current === step) return;
    landed.current = step;
    if (failed.current) return void ((failed.current = false), focusError());
    // A new step starts at its top, and says which it is
    panel.current?.scrollTo({ top: 0 });
    panel.current?.querySelector<HTMLElement>('[aria-current="step"]')?.focus({ preventScroll: true });
  }, [step]);
  const outerHost = useContext(DialogHost);
  const [host, setHost] = useState<HTMLDivElement | null>(null);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    // A pop-up opened from this one submits on its own (React passes its submit up to this form too)
    if (e && e.target !== e.currentTarget) return;
    if (busy) return;
    const clean = Object.fromEntries(shown.map((f) => [f.key, (draft[f.key] ?? '').trim()]));
    const missing: Record<string, string> = {};
    // Review change: Other saves what was typed under it
    for (const f of shown)
      if (hasOther(f) && clean[f.key] === 'Other') {
        const typed = (draft[otherKey(f.key)] ?? '').trim();
        if (typed) clean[f.key] = typed;
        else missing[otherKey(f.key)] = 'Enter what it is.';
      }
    for (const f of lastStep ? shown : shown.filter((x) => x.section && stepOf(x) === step)) {
      if (!isOptional(f, clean) && !clean[f.key]) missing[f.key] = f.missingText ?? (f.field.kind === 'select' ? 'Choose an option.' : f.field.kind === 'date' ? 'Choose a date.' : 'Enter a value.');
      else if (clean[f.key] && f.validate) {
        const err = f.validate(clean[f.key]);
        if (err) missing[f.key] = err;
      }
    }
    const extraOk = beforeSave && lastStep ? beforeSave() : true;
    if (Object.keys(missing).length) {
      setErrors(missing);
      // The first field with an error, once they're marked
      const at = stepOf(shown.find((f) => missing[f.key]));
      if (steps && at !== step) (failed.current = true), setStep(at);
      else requestAnimationFrame(focusError);
      return;
    }
    if (!extraOk) return;
    if (!lastStep) {
      if (onStep) setDraft({ ...draft, ...onStep(step + 1, draft) });
      setStep(step + 1);
      return;
    }
    onSave(clean);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    // Keys in a pop-up opened from this one are its own (React passes them up to this one too)
    if (!root.current?.contains(e.target as Node)) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      onCancel();
    }
    // The side arrows: ← and → (not while typing in a field)
    if (sides && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !(e.target as HTMLElement).closest('input, textarea, select, [contenteditable="true"]')) {
      e.preventDefault();
      (e.key === 'ArrowLeft' ? sides.onPrev : sides.onNext)();
    }
    // Keep Tab inside the dialog (with the side arrows, when there are some)
    const trap = sides ? root.current : panel.current;
    if (e.key === 'Tab' && trap) {
      const els = [...trap.querySelectorAll<HTMLElement>(`${FIELD_SELECTOR}, button:not(:disabled)`)].filter((el) => el.tabIndex >= 0);
      const i = els.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        els[els.length - 1]?.focus();
      } else if (!e.shiftKey && i === els.length - 1) {
        e.preventDefault();
        els[0]?.focus();
      }
    }
  };

  const change = (key: string) => (v: string) => {
    setDraft((d) => ({ ...d, [key]: v }));
    if (errors[key]) setErrors(({ [key]: _, ...rest }) => rest);
  };

  // One field (a section's fields go in its column when there are sections)
  const renderField = (f: FormDialogField) =>
          f.field.kind === 'custom' ? (
            <Fragment key={f.key}>{f.field.render(draft[f.key] ?? '', change(f.key), draft, errors[f.key], (k, v) => change(k)(v), setStep)}</Fragment>
          ) : f.field.kind === 'date' ? (
            <DatePicker
              key={f.key}
              label={titleCase(f.label)}
              required={!isOptional(f, draft)}
              placeholder={f.field.placeholder}
              value={draft[f.key] ?? ''}
              onValueChange={change(f.key)}
              helper={f.helper}
              error={errors[f.key]}
            />
          ) : f.field.kind === 'select' ? (
            <div key={f.key} className="hc-edit-dialog__select">
              <Select
                label={titleCase(f.label)}
                required={!isOptional(f, draft)}
                placeholder={draft[f.key] ? '' : 'Choose…'}
                options={f.field.options.map((o) => ({ value: o, label: titleCase(o) }))}
                value={draft[f.key] ?? ''}
                onValueChange={change(f.key)}
                helper={f.helper}
                error={errors[f.key]}
              />
              {hasOther(f) && draft[f.key] === 'Other' && (
                <Input
                  label={`Other ${titleCase(f.label)}`}
                  required
                  placeholder="Type it in"
                  value={draft[otherKey(f.key)] ?? ''}
                  onValueChange={change(otherKey(f.key))}
                  error={errors[otherKey(f.key)]}
                />
              )}
            </div>
          ) : (
            <Input
              key={f.key}
              label={titleCase(f.label)}
              required={!isOptional(f, draft)}
              type={f.field.kind}
              placeholder={f.field.placeholder}
              value={draft[f.key] ?? ''}
              onValueChange={change(f.key)}
              helper={f.helper}
              error={errors[f.key]}
            />
          );

  const dialog = (
    <div ref={root} className={`hc-edit-dialog hc-edit-dialog--${device}${sides ? ' hc-edit-dialog--sides' : ''}`} onKeyDown={onKeyDown}>
      <button type="button" className="hc-edit-dialog__scrim" aria-label="Close" tabIndex={-1} onClick={onCancel} />
      <Frame sides={sides}>
      <form ref={panel} className={['hc-edit-dialog__panel', width !== 'default' && `hc-edit-dialog__panel--${width}`, sections && 'hc-edit-dialog__panel--sections', sections && sectionsLayout === 'cards' && 'hc-edit-dialog__panel--cards'].filter(Boolean).join(' ')} role="dialog" aria-modal="true" aria-labelledby="hc-edit-dialog-title" onSubmit={submit} noValidate>
        {device === 'mobile' && <span className="hc-edit-dialog__grabber" aria-hidden />}
        {/* Review change: the title and × stay at the top while a long form scrolls (the × is in the header so it stays too) */}
        <div className="hc-edit-dialog__head">
          <DialogClose onClick={onCancel} />
          {titleAside ? (
            <div className="hc-edit-dialog__title-row">
              <h2 id="hc-edit-dialog-title" className="hc-h4">
                {titleCase(title)}
              </h2>
              {titleAside}
            </div>
          ) : (
            <h2 id="hc-edit-dialog-title" className="hc-h4">
              {titleCase(title)}
            </h2>
          )}
          {description && <p className="hc-medium hc-muted">{description}</p>}
          {steps && <Steps steps={steps.map((s) => s.title)} at={step} onGo={setStep} />}
        </div>
        {children}
        {sections ? (
          <>
            {shown.filter((f) => !f.section).map(renderField)}
            {sectionsLayout === 'cards' ? (
              <div className="hc-edit-dialog__cards">
                {inStep!
                  .filter((sec) => shown.some((f) => f.section === sec.id))
                  .map((sec) => {
                    const hint = typeof sec.hint === 'function' ? sec.hint(draft) : sec.hint;
                    return (
                      <section key={sec.id} className="hc-edit-dialog__card" aria-labelledby={`hc-edit-dialog-card-${sec.id}`}>
                        <div className="hc-edit-dialog__card-head">
                          <h3 id={`hc-edit-dialog-card-${sec.id}`} className="hc-h3">
                            {sec.title}
                            {sec.required?.(draft) && <RequiredMark />}
                          </h3>
                          {hint && <p className="hc-small hc-muted">{hint}</p>}
                        </div>
                        {shown.filter((f) => f.section === sec.id).map(renderField)}
                      </section>
                    );
                  })}
              </div>
            ) : (
              <div className="hc-edit-dialog__sections">
                {sections.map((sec) => (
                  <section key={sec.id} className="hc-edit-dialog__section" aria-label={sec.title}>
                    <h3 className="hc-small-semibold hc-edit-dialog__section-title">
                      {sec.title}
                      {sec.required?.(draft) && <RequiredMark />}
                    </h3>
                    {shown.filter((f) => f.section === sec.id).map(renderField)}
                  </section>
                ))}
              </div>
            )}
          </>
        ) : (
          shown.map(renderField)
        )}
        {after}
        <div className="hc-edit-dialog__actions">
          {summary && (
            <p className="hc-small hc-edit-dialog__summary" aria-live="polite">
              {summary(draft, step)}
            </p>
          )}
          {extraAction && (
            <Button
              variant={extraAction.variant ?? 'destructive'}
              fullWidth={device === 'mobile'}
              className="hc-edit-dialog__extra"
              onClick={() => extraAction.onClick(draft)}
            >
              {titleCase(extraAction.label)}
            </Button>
          )}
          {(cancelLabel !== null || step > 0) && (
            <Button variant="secondary" fullWidth={device === 'mobile'} onClick={step > 0 ? () => setStep(step - 1) : onCancel}>
              {step > 0 ? 'Back' : titleCase(cancelLabel!)}
            </Button>
          )}
          <Button
            type="submit"
            variant={submitVariant}
            fullWidth={device === 'mobile'}
            loading={busy}
            data-setup-edit={(countsAsEdit && lastStep) || undefined}
          >
            {lastStep ? titleCase(submitLabel) : 'Continue'}
          </Button>
        </div>
      </form>
      </Frame>
    </div>
  );
  const withHost = (
    <DialogHost.Provider value={host}>
      {dialog}
      <div ref={setHost} className="hc-edit-dialog-host" />
    </DialogHost.Provider>
  );
  return outerHost ? createPortal(withHost, outerHost) : withHost;
}

/** The steps at the top: a finished one goes back to it; on a phone only the current one shows its name */
function Steps({ steps, at, onGo }: { steps: string[]; at: number; onGo: (step: number) => void }) {
  return (
    <ol className="hc-edit-dialog__steps" aria-label="Steps">
      {steps.map((name, i) => {
        const inside = (
          <>
            <span className="hc-edit-dialog__step-mark" aria-hidden>
              {i < at ? <Icon name="check" size={16} /> : i + 1}
            </span>
            <span className="hc-visually-hidden">{`Step ${i + 1} of ${steps.length}${i < at ? ', done' : ''}: `}</span>
            <span className="hc-edit-dialog__step-name">{name}</span>
          </>
        );
        return (
          <li key={name} className={i < at ? 'is-done' : i === at ? 'is-current' : undefined}>
            {i < at ? (
              <button type="button" className="hc-edit-dialog__step hc-focus-ring" onClick={() => onGo(i)}>
                {inside}
              </button>
            ) : (
              <span className="hc-edit-dialog__step" {...(i === at && { 'aria-current': 'step' as const, tabIndex: -1 })}>
                {inside}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** With side arrows, the dialog and its two round arrows share a frame (the arrows sit halfway down its sides) */
function Frame({ sides, children }: { sides?: FormDialogProps['sides']; children: ReactNode }) {
  if (!sides) return <>{children}</>;
  return (
    <div className="hc-edit-dialog__frame">
      <button type="button" className="hc-edit-dialog__side hc-edit-dialog__side--prev hc-focus-ring" aria-label={sides.prevLabel} title={sides.prevLabel} onClick={sides.onPrev}>
        <Icon name="arrow-back" size={20} />
      </button>
      {children}
      <button type="button" className="hc-edit-dialog__side hc-edit-dialog__side--next hc-focus-ring" aria-label={sides.nextLabel} title={sides.nextLabel} onClick={sides.onNext}>
        <Icon name="arrow-back" size={20} />
      </button>
    </div>
  );
}

export type EditDialogProps = {
  /** Dialog title, e.g. "Edit monthly budget" */
  title: string;
  /** Field label */
  label: string;
  /** Optional line under the title */
  description?: string;
  field: EditField;
  value: string;
  /** Optional fields may be saved empty; required ones show "Enter a value." */
  optional?: boolean;
  onSave: (value: string) => void;
  onCancel: () => void;
};

/**
 * Review change: every Edit on the setup steps (Agent preferences: estimate times, monthly budget, urgency rules;
 * Household: spend limit) opens this one-field FormDialog instead of editing in place or doing nothing.
 */
export function EditDialog({ title, label, description, field, value, optional = false, onSave, onCancel }: EditDialogProps) {
  return (
    <FormDialog
      title={title}
      description={description}
      fields={[{ key: 'value', label, field, optional }]}
      values={{ value }}
      onSave={(v) => onSave(v.value)}
      onCancel={onCancel}
    />
  );
}
