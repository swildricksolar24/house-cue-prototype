import { createPortal } from 'react-dom';
import { pro } from '../data/sample';
import { FormDialog, type FormDialogField } from '../shells/EditDialog';
import { AsWeb } from './PrototypeContext';
import {
  PROPERTY_KINDS,
  SHARED_ROLES,
  describeProfile,
  normalizeProfile,
  openProfile,
  saveProfile,
  type Profile,
  type PropertyKind,
  type SharedRole,
} from './profiles';

/**
 * Review change (prototype only): Create New Profile, from the shortcuts panel and the Who uses HouseCue pop-up. A few
 * choices make a setup (profiles.ts): who, sample data or an empty new account, and for a homeowner how many properties
 * and what kind each is, a property shared with you, Pro businesses and the page it opens on; for a pro, more businesses
 * and their own home. Create and Open opens it (and saves it to My profiles unless you say not to). Choices that need
 * the sample data only show with it.
 */
const ROLES = { Homeowner: 'homeowner', Pro: 'pro', Tenant: 'tenant' } as const;
const SAMPLE = 'Sample data';
const EMPTY = 'Empty new account';
const STARTS = { Dashboard: 'dashboard', Properties: 'properties', 'First property': 'property' } as const;
const NONE = 'None';

const is = (v: Record<string, string>, role: keyof typeof ROLES) => v.role === role;
const sample = (v: Record<string, string>) => v.data === SAMPLE;

export function ProfileDialog({ onCancel }: { onCancel: () => void }) {
  const fields: FormDialogField[] = [
    { key: 'role', label: 'Who', field: { kind: 'select', options: Object.keys(ROLES) } },
    { key: 'data', label: 'Data', field: { kind: 'select', options: [SAMPLE, EMPTY] } },
    { key: 'count', label: 'Properties', field: { kind: 'select', options: ['1', '2', '3', '4'] }, showIf: (v) => is(v, 'Homeowner') },
    ...[1, 2, 3, 4].map(
      (i): FormDialogField => ({
        key: `kind${i}`,
        label: `Property ${i}`,
        field: { kind: 'select', options: [...PROPERTY_KINDS] },
        showIf: (v) => is(v, 'Homeowner') && Number(v.count) >= i,
      }),
    ),
    { key: 'shared', label: 'Shared with you', field: { kind: 'select', options: [NONE, ...SHARED_ROLES] }, showIf: (v) => is(v, 'Homeowner') && sample(v) },
    { key: 'pros', label: 'Pro businesses', field: { kind: 'select', options: [NONE, '1', '2'] }, showIf: (v) => is(v, 'Homeowner') && sample(v) },
    ...[1, 2].map(
      (i): FormDialogField => ({
        key: `pro${i}`,
        label: `Pro business ${i}`,
        field: { kind: 'text', placeholder: 'Business name' },
        showIf: (v) => is(v, 'Homeowner') && sample(v) && Number(v.pros) >= i,
      }),
    ),
    { key: 'business', label: 'Business name', field: { kind: 'text', placeholder: 'e.g. Hill Valley Plumbing' }, showIf: (v) => is(v, 'Pro') && !sample(v) },
    { key: 'more', label: `More Pro businesses (besides ${pro.business})`, field: { kind: 'select', options: [NONE, '1', '2'] }, showIf: (v) => is(v, 'Pro') && sample(v) },
    ...[1, 2].map(
      (i): FormDialogField => ({
        key: `more${i}`,
        label: `Business ${i + 1}`,
        field: { kind: 'text', placeholder: 'Business name' },
        showIf: (v) => is(v, 'Pro') && sample(v) && Number(v.more) >= i,
      }),
    ),
    { key: 'home', label: 'Their own home', field: { kind: 'select', options: ['No', 'Yes'] }, showIf: (v) => is(v, 'Pro') && sample(v) },
    { key: 'start', label: 'Opens on', field: { kind: 'select', options: Object.keys(STARTS) }, showIf: (v) => is(v, 'Homeowner') },
    { key: 'name', label: 'Profile name', field: { kind: 'text', placeholder: 'Leave blank to name it from the choices' }, optional: true },
    { key: 'save', label: 'Save to My profiles', field: { kind: 'select', options: ['Yes', 'No'] } },
  ];

  const values: Record<string, string> = {
    role: 'Homeowner',
    data: SAMPLE,
    count: '1',
    kind1: 'Primary Residence',
    kind2: 'Additional Residence',
    kind3: 'Long-Term Rental',
    kind4: 'Short-Term Rental',
    shared: NONE,
    pros: NONE,
    pro1: 'McFly Electric',
    pro2: 'Hill Valley Property Management',
    business: 'Hill Valley Plumbing',
    more: NONE,
    more1: 'Diaz Property Management',
    more2: 'Diaz Electric',
    home: 'No',
    start: 'Dashboard',
    name: '',
    save: 'Yes',
  };

  const build = (v: Record<string, string>): Profile => {
    const role = ROLES[v.role as keyof typeof ROLES] ?? 'homeowner';
    const data = v.data === EMPTY ? 'empty' : 'sample';
    const n = (k: string) => (v[k] === NONE ? 0 : Number(v[k]) || 0);
    const profile: Profile = normalizeProfile({
      id: `saved-${Date.now().toString(36)}`,
      name: '',
      role,
      data,
      properties:
        role === 'homeowner'
          ? Array.from({ length: Number(v.count) || 1 }, (_, i) => v[`kind${i + 1}`] as PropertyKind)
          : role === 'pro' && v.home === 'Yes'
            ? ['Primary Residence']
            : [],
      shared: v.shared && v.shared !== NONE ? (v.shared as SharedRole) : null,
      businesses:
        role === 'homeowner'
          ? Array.from({ length: n('pros') }, (_, i) => v[`pro${i + 1}`]?.trim() || `Pro business ${i + 1}`)
          : role === 'pro'
            ? data === 'empty'
              ? [v.business?.trim() || 'Hill Valley Plumbing']
              : [pro.business, ...Array.from({ length: n('more') }, (_, i) => v[`more${i + 1}`]?.trim() || `Business ${i + 2}`)]
            : [],
      start: STARTS[v.start as keyof typeof STARTS] ?? 'dashboard',
    });
    return { ...profile, name: v.name?.trim() || describeProfile(profile) };
  };

  // A prototype tool, not a screen: a centred pop-up over the window even in phone view
  return createPortal(
    <AsWeb>
      <FormDialog
        title="Create New Profile"
        description="Pick a setup to see the screens with. Opening it clears this tab’s prototype state and signs you in as it."
        fields={fields}
        values={values}
        submitLabel="Create and Open"
        countsAsEdit={false}
        onSave={(v) => {
          const p = build(v);
          if (v.save !== 'No') saveProfile(p);
          openProfile(p);
        }}
        onCancel={onCancel}
      />
    </AsWeb>,
    document.body,
  );
}
