import { useSyncExternalStore } from 'react';

/**
 * Review change: the tenant's emergency alert (tenant Emergency, C22). The tenant alerts their landlord; the landlord
 * sends a pro, or, with no answer in 15 minutes, HouseCue books a 24/7 pro under the landlord's emergency rules (the
 * same rule the landlord's agent chat shows, C09 ?state=rental-emergency). The tenant Home lists it at the top of
 * Requests and visits. sessionStorage, prototype only.
 *
 * stage: waiting = alert sent, waiting for the landlord · landlord = the landlord answered and is sending a pro ·
 * booked = no answer in 15 min, HouseCue booked a pro.
 */
export type EmergencyKind = 'water' | 'hvac' | 'electrical' | 'other';
export type EmergencyStage = 'waiting' | 'landlord' | 'booked';
export type TenantEmergency = { kind: EmergencyKind; note: string; stage: EmergencyStage };

export const EMERGENCY_KINDS: { id: EmergencyKind; title: string; description: string }[] = [
  { id: 'water', title: 'Water leak', description: 'Water where it shouldn’t be' },
  { id: 'hvac', title: 'No heat or cooling', description: 'System down in extreme weather' },
  { id: 'electrical', title: 'Electrical', description: 'Sparks, burning smell, no power' },
  { id: 'other', title: 'Something else', description: 'Sewage, roof, broken lock' },
];
export const emergencyTitle = (k: EmergencyKind) => EMERGENCY_KINDS.find((x) => x.id === k)?.title ?? 'Emergency';

/** Sample times (the Figma emergency frames start at 2:14 AM) */
export const ALERTED_AT = '2:14 AM';
export const ANSWER_BY = '2:29 AM';
export const PRO_ETA = '2:55 AM';
/** The 24/7 pro the landlord or HouseCue sends, by kind (invented names) */
const PROS: Record<EmergencyKind, string> = {
  water: 'Monsoon Plumbing',
  hvac: 'Bluequail Air Service',
  electrical: 'Saguaro Electric',
  other: 'Valley 24/7 Repairs',
};
export const proFor = (k: EmergencyKind) => PROS[k];

const KEY = 'hc-tenant-emergency';
const listeners = new Set<() => void>();
let version = 0;

export function getTenantEmergency(): TenantEmergency | null {
  try {
    const v = sessionStorage.getItem(KEY);
    return v ? (JSON.parse(v) as TenantEmergency) : null;
  } catch {
    return null;
  }
}

export function setTenantEmergency(e: TenantEmergency | null) {
  try {
    if (e) sessionStorage.setItem(KEY, JSON.stringify(e));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* storage unavailable */
  }
  version++;
  listeners.forEach((fn) => fn());
}

export function useTenantEmergency() {
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => version,
  );
  return getTenantEmergency();
}
