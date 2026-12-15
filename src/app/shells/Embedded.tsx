import { createContext, useContext, type ReactNode } from 'react';

/**
 * Review change: a whole screen shown inside another page, e.g. Rooms and materials (C63) as the Rooms tab of the Home
 * page (C95). Inside <Embedded>, MobileShell and WebShell leave out their frame (status bar, app bar, tab bar, side nav,
 * breadcrumb, footer) and render only the screen's content, so the screen keeps all its behaviour (lists, dialogs,
 * saving) without a second copy. Screens can ask `useEmbedded()` to drop their own page title or breadcrumb.
 */
const EmbeddedContext = createContext(false);

export function Embedded({ children }: { children: ReactNode }) {
  return <EmbeddedContext.Provider value>{children}</EmbeddedContext.Provider>;
}

/** True when the screen is shown inside another page (see Embedded) */
export const useEmbedded = () => useContext(EmbeddedContext);
