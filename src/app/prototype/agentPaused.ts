import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Review change: "Agent paused" switch in the prototype shortcuts panel (DemoTools). When on, the agent is paused
 * everywhere (the kill switch): Agent is greyed out in the side nav, the ☰ menu and the phone's tab bar, and Emergency
 * opens in its paused state (call directly), the same as ?state=paused. Remembered for the session. Prototype only.
 */
/** Tooltip on the Agent menu item and tab while the agent is paused */
export const AGENT_PAUSED = 'Your agent is paused right now';

const KEY = 'hc-proto-agent-paused';
const listeners = new Set<() => void>();

const read = () => {
  try {
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};

let paused = read();

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function setAgentPaused(on: boolean) {
  paused = on;
  try {
    sessionStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    /* storage unavailable */
  }
  listeners.forEach((fn) => fn());
}

export function useAgentPaused(): boolean {
  return useSyncExternalStore(subscribe, () => paused, () => false);
}

/**
 * Review change: a screen with a paused state (Emergency ?state=paused) and the switch stay in step. Opening the page
 * with ?state=paused turns the switch on (so Agent greys out in the menus); turning the switch off drops ?state=paused
 * from the address, so the page and Agent come back together. Returns whether to show the paused state.
 */
export function useAgentPausedState(): boolean {
  const [params, setParams] = useSearchParams();
  const fromUrl = params.get('state') === 'paused';
  const paused = useAgentPaused();
  const was = useRef(paused);
  useLayoutEffect(() => {
    if (fromUrl) setAgentPaused(true);
  }, [fromUrl]);
  useLayoutEffect(() => {
    if (was.current && !paused && fromUrl) {
      const next = new URLSearchParams(params);
      next.delete('state');
      setParams(next, { replace: true });
    }
    was.current = paused;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused]);
  return paused || fromUrl;
}
