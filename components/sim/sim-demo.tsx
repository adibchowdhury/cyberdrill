"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { commit } from "@/lib/sim/engine";
import { DEMO_COMMANDS, DEMO_POWERSHELL, buildDemoTimeline, replayDemoScript } from "@/lib/sim/demo-script";
import type { DemoEvent } from "@/lib/sim/demo-script";
import { createWindowsServer2025 } from "@/lib/sim/machines/windows-server-2025";
import type { Action, FsFailure, MachineState } from "@/lib/sim/types";
import { MachineScreen } from "./windows-server";
import { DemoInputContext, DemoRunContext, DemoSeedContext, SimContext } from "./sim-context";
import type { Launch } from "./sim-context";

/** The screen beside the ticket column, in the demo's 1280 by 800 frame. */
const BOUNDS = { width: 894, height: 774 };

function useDemoDispatch(stateRef: { current: MachineState }, setState: (state: MachineState) => void) {
  return useCallback(
    (action: Action): FsFailure | null => {
      const outcome = commit(stateRef.current, action, new Date().toISOString());
      stateRef.current = outcome.state;
      setState(outcome.state);
      return outcome.error;
    },
    [setState, stateRef],
  );
}

function DemoShell({
  state,
  dispatch,
  stateRef,
  typed,
  runRef,
  seed,
  complete,
}: {
  state: MachineState;
  dispatch: (action: Action) => FsFailure | null;
  stateRef: { current: MachineState };
  typed: string;
  runRef: { current: ((line: string) => void) | null };
  seed: string[] | null;
  complete: boolean;
}) {
  const closers = useRef(new Map<string, () => void>());
  const openLaunch = useCallback(
    (launch: Launch) => {
      if (launch.kind !== "powershell") return;
      dispatch({ type: "ui.open", ...DEMO_POWERSHELL });
    },
    [dispatch],
  );
  const requestClose = useCallback(
    (id: string) => {
      const close = closers.current.get(id);
      if (close) close();
      else dispatch({ type: "ui.close", id });
    },
    [dispatch],
  );
  const registerCloser = useCallback((id: string, close: () => void) => {
    closers.current.set(id, close);
    return () => closers.current.delete(id);
  }, []);
  const restart = useCallback(() => {}, []);
  const signOut = useCallback(() => {}, []);
  const shutDown = useCallback(() => {}, []);
  const api = { state, dispatch, bounds: BOUNDS, reduced: false, openLaunch, requestClose, registerCloser, restart, signOut, shutDown, stateRef };
  return (
    <div className="h-full w-full" style={{ pointerEvents: "none" }} inert aria-hidden="true">
      <SimContext.Provider value={api}>
        <DemoInputContext.Provider value={typed}>
          <DemoRunContext.Provider value={runRef}>
            <DemoSeedContext.Provider value={seed}>
              <MachineScreen complete={complete} />
            </DemoSeedContext.Provider>
          </DemoRunContext.Provider>
        </DemoInputContext.Provider>
      </SimContext.Provider>
    </div>
  );
}

function StillDemo({ onReady }: { onReady?: () => void }) {
  const frozen = useState(() => replayDemoScript())[0];
  const stateRef = useRef(frozen.state);
  const runRef = useRef<((line: string) => void) | null>(null);
  const dispatch = useDemoDispatch(stateRef, () => {});
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => onReady?.());
    return () => window.cancelAnimationFrame(frame);
  }, [onReady]);
  return <DemoShell state={frozen.state} dispatch={dispatch} stateRef={stateRef} typed="" runRef={runRef} seed={frozen.lines} complete />;
}

function LiveDemo({ playing, onReady, onLoop }: { playing: boolean; onReady?: () => void; onLoop: () => void }) {
  const [state, setState] = useState(createWindowsServer2025);
  const [typed, setTyped] = useState("");
  const [complete, setComplete] = useState(false);
  const stateRef = useRef(state);
  const runRef = useRef<((line: string) => void) | null>(null);
  const onLoopRef = useRef(onLoop);
  const elapsed = useRef(0);
  const applied = useRef(0);
  const dispatch = useDemoDispatch(stateRef, setState);
  const script = useRef<DemoEvent[]>(buildDemoTimeline(DEMO_COMMANDS));

  useEffect(() => {
    onLoopRef.current = onLoop;
  }, [onLoop]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => onReady?.());
    return () => window.cancelAnimationFrame(frame);
  }, [onReady]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      elapsed.current += Math.min(80, now - last);
      last = now;
      const events = script.current;
      while (applied.current < events.length && events[applied.current].at <= elapsed.current) {
        const event = events[applied.current];
        applied.current += 1;
        if (event.kind === "open") dispatch({ type: "ui.open", ...DEMO_POWERSHELL });
        else if (event.kind === "type") setTyped(event.text);
        else if (event.kind === "enter") {
          setTyped("");
          runRef.current?.(event.command);
        } else if (event.kind === "toast") setComplete(true);
        else onLoopRef.current();
      }
      if (applied.current < events.length) raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [dispatch, playing]);

  return <DemoShell state={state} dispatch={dispatch} stateRef={stateRef} typed={typed} runRef={runRef} seed={null} complete={complete} />;
}

export function SimDemo({ playing, onReady, still = false }: { playing: boolean; onReady?: () => void; still?: boolean }) {
  const [epoch, setEpoch] = useState(0);
  if (still) return <StillDemo onReady={onReady} />;
  return <LiveDemo key={epoch} playing={playing} onReady={onReady} onLoop={() => setEpoch((value) => value + 1)} />;
}
