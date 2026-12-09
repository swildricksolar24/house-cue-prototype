import { useEffect, useState, useSyncExternalStore } from 'react';
import { createSignal, loadText, saveText } from './store';

/**
 * Review change: "Connections fail" switch in the prototype shortcuts panel (DemoTools). When on, connecting a calendar,
 * an email account or a smart-home platform (C43, C44, C46) ends in a failure panel instead of "Connected", so the
 * error path can be shown. The switch only appears on screens that connect something (they call useConnectFail) and
 * is remembered for the session. Prototype only.
 */
const KEY = 'hc-proto-connect-fail';
const { subscribe, emit } = createSignal();
let fail = loadText('session', KEY) === '1';
let screens = 0;

export function setConnectFail(on: boolean) {
  fail = on;
  saveText('session', KEY, on ? '1' : '0');
  emit();
}

/** For screens that connect something: whether connecting should fail. Also shows the switch in the panel. */
export function useConnectFail(): boolean {
  useEffect(() => {
    screens += 1;
    emit();
    return () => {
      screens -= 1;
      emit();
    };
  }, []);
  return useSyncExternalStore(subscribe, () => fail, () => false);
}

/** For the panel: show the switch (a connecting screen is open) and its state */
export function useConnectFailSwitch(): { visible: boolean; on: boolean } {
  const snap = useSyncExternalStore(subscribe, () => `${screens > 0 ? 1 : 0}${fail ? 1 : 0}`, () => '00');
  return { visible: snap[0] === '1', on: snap[1] === '1' };
}

/**
 * Connecting an account on a page (C43 calendar, C44 email): Connect sets connecting, and after a short wait the chosen
 * account (target) is connected, or, with "Connections fail" on, failedFor names it and the failure panel shows.
 */
export function useConnectFlow(target: string) {
  const [connected, setConnected] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  // Review change: "Connections fail" (prototype shortcuts panel) makes connecting end in the failure panel
  const fail = useConnectFail();
  const [failedFor, setFailedFor] = useState<string | null>(null);
  useEffect(() => {
    if (!connecting) return;
    const t = setTimeout(() => {
      if (fail) setFailedFor(target);
      else setConnected(target);
      setConnecting(false);
    }, 900);
    return () => clearTimeout(t);
  }, [connecting, target, fail]);
  return { connected, setConnected, connecting, setConnecting, failedFor, setFailedFor };
}
