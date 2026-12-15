import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { accountHomes, type AccountHome } from '../data/sample';
import { getNewHome, useNewUser } from './newUser';
import { loadAddedHomes, usePropertiesChanged } from './properties';

const STORAGE_KEY = 'hc-current-home';
/** Review change: homes joined by accepting an invite (prototype shortcuts → Receive an invite) */
const JOINED_KEY = 'hc-joined-homes';

type HomeState = {
  home: AccountHome;
  homes: AccountHome[];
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
    const homes = newHome
      ? [newHome, ...loadAddedHomes(true)]
      : [...accountHomes, ...joined.filter((j) => !accountHomes.some((h) => h.id === j.id)), ...loadAddedHomes(false)];
    currentHome = homes.find((h) => h.id === homeId) ?? homes[0];
    return {
      home: currentHome,
      homes,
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

/** Current home and the account's homes. Falls back to the first home outside the provider (e.g. Storybook). */
export function useCurrentHome(): HomeState {
  return useContext(Ctx) ?? { home: accountHomes[0], homes: accountHomes, setHomeId: () => {}, addHome: () => {} };
}
