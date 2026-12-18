import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { accountHomes, type AccountHome } from '../data/sample';
import { getNewHome, useNewUser } from './newUser';
import { loadAddedHomes, loadInactiveHomes, loadRemovedHomes, usePropertiesChanged, type InactiveInfo } from './properties';

const STORAGE_KEY = 'hc-current-home';
/** Review change: homes joined by accepting an invite (prototype shortcuts → Receive an invite) */
const JOINED_KEY = 'hc-joined-homes';

type HomeState = {
  home: AccountHome;
  /** Every property on the account, active or not */
  homes: AccountHome[];
  /** Review change: the ones not marked inactive (home pickers, the all-properties pages, the menu's one-property rule) */
  activeHomes: AccountHome[];
  /** Review change: the inactive ones, with why and since when */
  inactive: Record<string, InactiveInfo>;
  /** Review change: the property the prototype's sample records belong to (the account's first; the new homeowner's
   * own home); the others start with none. Null once it's removed. */
  recordsHomeId: string | null;
  setHomeId: (id: string) => void;
  /** Add a home to the account (e.g. after accepting an invite); does nothing if it's already there */
  addHome: (home: AccountHome) => void;
};

const Ctx = createContext<HomeState | null>(null);

function load() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function loadJoined(): AccountHome[] {
  try {
    return JSON.parse(localStorage.getItem(JOINED_KEY) ?? '[]') as AccountHome[];
  } catch {
    return [];
  }
}

/** The home picked in the header / side nav home picker, remembered per viewer. */
/** Review change: the current home as last drawn, for code that isn't a component (breadcrumb builders) */
let currentHome: AccountHome = accountHomes[0];
export const currentHomeNow = () => currentHome;

export function HomeProvider({ children }: { children: ReactNode }) {
  const [homeId, setId] = useState(() => load() ?? accountHomes[0].id);
  const [joined, setJoined] = useState<AccountHome[]>(loadJoined);
  // Review change: the new homeowner (prototype/newUser.ts) has one home, the one they added on Your home (C04)
  const newUser = useNewUser();
  // Review change: the new home's address is a dependency too, so the address saved on Your home shows straight away
  // (it was only picked up when something else changed, e.g. a reload)
  const newHomeKey = newUser === 'homeowner' ? JSON.stringify(getNewHome()) : '';
  // Review change: and the properties added with Add Property (prototype/properties.ts), after the account's homes
  const propertiesVersion = usePropertiesChanged();
  const value = useMemo<HomeState>(() => {
    const newHome: AccountHome | null = newHomeKey ? JSON.parse(newHomeKey) : null;
    const all = newHome
      ? [newHome, ...loadAddedHomes(true)]
      : [...accountHomes, ...joined.filter((j) => !accountHomes.some((h) => h.id === j.id)), ...loadAddedHomes(false)];
    // Review change: less the ones taken off with Remove Property (prototype/properties.ts). Review change: the last one
    // can be removed too; with none left, the pages that need a home keep the account's first (Property asks to add one)
    const removed = loadRemovedHomes(!!newHome);
    const homes = all.filter((h) => !removed.includes(h.id));
    const inactive = loadInactiveHomes(!!newHome);
    const activeHomes = homes.filter((h) => !inactive[h.id]);
    const recordsHomeId = removed.includes(all[0].id) ? null : all[0].id;
    // The picked home, else the first active one (an inactive one stays current while it's open, e.g. after marking it)
    currentHome = homes.find((h) => h.id === homeId) ?? activeHomes[0] ?? homes[0] ?? all[0];
    return {
      home: currentHome,
      homes,
      activeHomes,
      inactive,
      recordsHomeId,
      setHomeId: (id) => {
        setId(id);
        try {
          localStorage.setItem(STORAGE_KEY, id);
        } catch {
          /* storage unavailable */
        }
      },
      addHome: (home) =>
        setJoined((list) => {
          if (list.some((h) => h.id === home.id) || accountHomes.some((h) => h.id === home.id)) return list;
          const next = [...list, home];
          try {
            localStorage.setItem(JOINED_KEY, JSON.stringify(next));
          } catch {
            /* storage unavailable */
          }
          return next;
        }),
    };
    // propertiesVersion: redraw when a property is added
  }, [homeId, joined, newHomeKey, propertiesVersion]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Review change: the homeowner has one property (or none yet): the menu's Property then opens it (shells/navPaths.ts),
 * and the side menu has no Overview section (homeownerSinglePropertyMenu) */
export const useSingleProperty = () => useCurrentHome().activeHomes.length <= 1;

/** Current home and the account's homes. Falls back to the first home outside the provider (e.g. Storybook). */
export function useCurrentHome(): HomeState {
  return useContext(Ctx) ?? { home: accountHomes[0], homes: accountHomes, activeHomes: accountHomes, inactive: {}, recordsHomeId: accountHomes[0].id, setHomeId: () => {}, addHome: () => {} };
}
