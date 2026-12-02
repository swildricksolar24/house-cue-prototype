import { useSyncExternalStore } from 'react';

/**
 * Review change: requests a tenant sends with Report an issue (C13) this visit. Each one opens its status page (the
 * tenant job tracker, C18 ?request=<id>) and is listed first on the tenant's Jobs (Active) and Home (Requests and
 * visits) until it's cancelled. stage: sent = with the landlord, waiting to hear back · booked = the landlord approved and
 * a pro is booked (prototype shortcuts → Landlord approves). sessionStorage, prototype only.
 */
export type RequestFrom = 'jobs' | 'agent' | 'home';
export type TenantRequest = {
  id: string;
  /** The tenant this request belongs to (persona tenantId) */
  tenantId: string;
  title: string;
  description: string;
  room: string;
  category: string;
  /** e.g. "3 photos · 1 video", "2 files", "None" */
  attachments: string;
  /** Where Report an issue was opened from: the status page's breadcrumb and nav follow it */
  from: RequestFrom;
  stage: 'sent' | 'booked';
};

/** Sample booking when the landlord approves (invented) */
export const REQUEST_BOOKING = { pro: 'Bluequail Air', visit: 'Tue Dec 9, 8–10 AM' };

const KEY = 'hc-tenant-requests';
const listeners = new Set<() => void>();
let version = 0;

const read = (): TenantRequest[] => {
  try {
    const v = sessionStorage.getItem(KEY);
    return v ? (JSON.parse(v) as TenantRequest[]) : [];
  } catch {
    return [];
  }
};
const write = (list: TenantRequest[]) => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable */
  }
  version++;
  listeners.forEach((fn) => fn());
};

/** A short title from what the tenant wrote: its first phrase, e.g. "Water under the kitchen sink" */
export function requestTitle(description: string, room: string) {
  const first = description.split(/[.;!?\n]/)[0].trim();
  const text = first || room || 'New request';
  const short = text.length > 48 ? `${text.slice(0, 45).trimEnd()}…` : text;
  return short.charAt(0).toUpperCase() + short.slice(1);
}

/** Newest first, for one tenant */
export const getTenantRequests = (tenantId: string) => read().filter((r) => r.tenantId === tenantId);
export const getTenantRequest = (id: string | null) => (id ? read().find((r) => r.id === id) : undefined);

export function addTenantRequest(r: Omit<TenantRequest, 'id' | 'stage'>): TenantRequest {
  const request: TenantRequest = { ...r, id: `req-${Date.now()}`, stage: 'sent' };
  write([request, ...read()]);
  return request;
}

export const updateTenantRequest = (id: string, changes: Partial<TenantRequest>) =>
  write(read().map((r) => (r.id === id ? { ...r, ...changes } : r)));

export const cancelTenantRequest = (id: string) => write(read().filter((r) => r.id !== id));

/** Re-render when requests change */
export function useTenantRequests(tenantId: string) {
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => version,
  );
  return getTenantRequests(tenantId);
}
