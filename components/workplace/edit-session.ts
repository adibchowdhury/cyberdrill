import { baseline } from "@/lib/workplace/environments/baseline";
import {
  cableChoices,
  connectPorts,
  duplicateTarget,
  environmentProblem,
  moveRackUnit,
  moveTarget,
  patchDevice,
  placeItem,
  removalPrompt,
  removeLink,
  removeTarget,
  rotateTarget,
  type CableChoice,
} from "@/lib/workplace/edit";
import type { EnvironmentConfig } from "@/lib/workplace/types";

export type EditSelection = { kind: "device" | "rack" | "link"; id: string } | null;
export type EditTool = "select" | "cable" | "delete";

export type EditDialog = { message: string; confirm: string; run: () => void } | null;
export type EditPicker = { fromId: string; toId: string; choices: CableChoice[] } | null;

type Session = {
  config: EnvironmentConfig;
  past: EnvironmentConfig[];
  future: EnvironmentConfig[];
  selection: EditSelection;
  tool: EditTool;
  placing: { itemId: string; turns: number } | null;
  moving: boolean;
  grid: boolean;
  cableFrom: string | null;
  picker: EditPicker;
  toasts: { id: number; message: string }[];
  dialog: EditDialog;
  hydrated: boolean;
  dirty: boolean;
};

let toastSerial = 1;
const initialSession: Session = {
  config: baseline,
  past: [],
  future: [],
  selection: null,
  tool: "select",
  placing: null,
  moving: false,
  grid: true,
  cableFrom: null,
  picker: null,
  toasts: [],
  dialog: null,
  hydrated: false,
  dirty: false,
};

let session = initialSession;

const listeners = new Set<() => void>();

function emit(next: Session) {
  session = next;
  listeners.forEach((listener) => listener());
}

export function subscribeEdit(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getEdit() {
  return session;
}

export function getServerEdit() {
  return initialSession;
}

function toast(message: string, current = session) {
  const id = toastSerial;
  toastSerial += 1;
  return { ...current, toasts: [...current.toasts, { id, message }] };
}

function apply(result: { config: EnvironmentConfig } | { error: string }, extra: Partial<Session> = {}) {
  if ("error" in result) {
    emit(toast(result.error));
    return;
  }
  const past = [...session.past, session.config];
  if (past.length > 100) past.shift();
  emit({ ...session, ...extra, config: result.config, past, future: [], dirty: true, picker: extra.picker ?? null });
}

export function editToast(message: string) {
  emit(toast(message));
}

export function dismissToast(id: number) {
  emit({ ...session, toasts: session.toasts.filter((item) => item.id !== id) });
}

export function closeEditDialog() {
  emit({ ...session, dialog: null });
}

export function confirmEditDialog() {
  const dialog = session.dialog;
  emit({ ...session, dialog: null });
  dialog?.run();
}

export function setEditTool(tool: EditTool) {
  emit({ ...session, tool, placing: null, moving: false, cableFrom: null, picker: null });
}

export function toggleEditGrid() {
  emit({ ...session, grid: !session.grid });
}

export function beginPlace(itemId: string) {
  emit({ ...session, placing: { itemId, turns: session.placing?.itemId === itemId ? session.placing.turns : 0 }, moving: false, tool: "select", cableFrom: null, picker: null });
}

export function cancelPlace() {
  emit({ ...session, placing: null, moving: false, cableFrom: null, picker: null });
}

export function rotatePlacement() {
  if (session.placing) {
    emit({ ...session, placing: { ...session.placing, turns: session.placing.turns + 1 } });
    return;
  }
  if (!session.selection || session.selection.kind === "link") return;
  apply(rotateTarget(session.config, session.selection.id));
}

export function selectEdit(selection: EditSelection) {
  if (session.tool === "delete" && selection) {
    if (selection.kind === "link") {
      apply(removeLink(session.config, selection.id), { selection: null });
      return;
    }
    requestRemove(selection.id);
    return;
  }
  if (selection?.kind === "link") {
    emit({ ...session, selection, cableFrom: null, picker: null });
    return;
  }
  if (session.tool === "cable" && selection?.kind === "device") {
    if (!session.cableFrom) {
      emit({ ...session, cableFrom: selection.id, selection });
      return;
    }
    if (session.cableFrom === selection.id) {
      emit({ ...session, cableFrom: null });
      return;
    }
    const proposed = cableChoices(session.config, session.cableFrom, selection.id);
    if ("error" in proposed) {
      emit(toast(proposed.error, { ...session, cableFrom: null }));
      return;
    }
    if (proposed.choices.length === 1) {
      const choice = proposed.choices[0];
      if (!choice) return;
      const from = session.config.devices.find((item) => item.id === session.cableFrom);
      const to = session.config.devices.find((item) => item.id === selection.id);
      if (!from || !to) return;
      apply(connectPorts(session.config, from, choice.port, to, choice.other), { cableFrom: null, selection: null });
      return;
    }
    emit({ ...session, picker: { fromId: session.cableFrom, toId: selection.id, choices: proposed.choices }, cableFrom: null, selection });
    return;
  }
  emit({ ...session, selection, cableFrom: null, picker: null });
}

export function chooseCable(index: number) {
  const picker = session.picker;
  const choice = picker?.choices[index];
  if (!picker || !choice) return;
  const from = session.config.devices.find((item) => item.id === picker.fromId);
  const to = session.config.devices.find((item) => item.id === picker.toId);
  if (!from || !to) return;
  apply(connectPorts(session.config, from, choice.port, to, choice.other), { picker: null, cableFrom: null });
}

export function commitPlace(x: number, z: number, keep: boolean) {
  if (!session.placing) return;
  const result = placeItem(session.config, session.placing.itemId, x, z, session.placing.turns);
  if ("error" in result) {
    emit(toast(result.error));
    return;
  }
  apply(result, { placing: keep ? session.placing : null });
}

export function commitMove(x: number, z: number) {
  if (!session.moving || !session.selection || session.selection.kind === "link") return;
  const turns = (() => {
    if (session.selection.kind === "rack") {
      const rack = session.config.racks.find((item) => item.id === session.selection?.id);
      return rack ? Math.round(rack.rotationY / (Math.PI / 2)) : 0;
    }
    const device = session.config.devices.find((item) => item.id === session.selection?.id);
    if (!device || !("position" in device.placement)) return 0;
    return Math.round(device.placement.rotationY / (Math.PI / 2));
  })();
  apply(moveTarget(session.config, session.selection.id, x, z, turns), { moving: false });
}

export function startMove() {
  if (!session.selection || session.selection.kind === "link") return;
  emit({ ...session, moving: true, placing: null });
}

export function nudgeSelection(dx: number, dz: number) {
  if (!session.selection || session.selection.kind === "link") return;
  const rack = session.config.racks.find((item) => item.id === session.selection?.id);
  if (rack) {
    apply(moveTarget(session.config, rack.id, rack.position[0] + dx, rack.position[2] + dz, Math.round(rack.rotationY / (Math.PI / 2))));
    return;
  }
  const device = session.config.devices.find((item) => item.id === session.selection?.id);
  if (!device || !("position" in device.placement)) return;
  apply(moveTarget(session.config, device.id, device.placement.position[0] + dx, device.placement.position[2] + dz, Math.round(device.placement.rotationY / (Math.PI / 2))));
}

export function duplicateSelection() {
  if (!session.selection || session.selection.kind === "link") return;
  apply(duplicateTarget(session.config, session.selection.id));
}

function finishRemove(id: string, withContents: boolean) {
  const result = removeTarget(session.config, id, withContents);
  if ("error" in result) {
    emit(toast(result.error));
    return;
  }
  const selection = session.selection?.id === id ? null : session.selection;
  apply(result, { selection });
}

export function requestRemove(id: string) {
  const prompt = removalPrompt(session.config, id);
  if (!prompt) {
    finishRemove(id, false);
    return;
  }
  emit({ ...session, dialog: { message: prompt, confirm: "Remove", run: () => finishRemove(id, true) } });
}

export function deleteSelection() {
  if (!session.selection) return;
  if (session.selection.kind === "link") {
    apply(removeLink(session.config, session.selection.id), { selection: null });
    return;
  }
  requestRemove(session.selection.id);
}

export function updateDevice(id: string, patch: { hostname?: string; role?: string; notes?: string }) {
  apply(patchDevice(session.config, id, patch));
}

export function relocateUnit(id: string, uPosition: number) {
  apply(moveRackUnit(session.config, id, uPosition));
}

export function undoEdit() {
  const previous = session.past[session.past.length - 1];
  if (!previous) return;
  emit({ ...session, config: previous, past: session.past.slice(0, -1), future: [...session.future, session.config], dirty: true, picker: null });
}

export function redoEdit() {
  const next = session.future[session.future.length - 1];
  if (!next) return;
  emit({ ...session, config: next, future: session.future.slice(0, -1), past: [...session.past, session.config], dirty: true, picker: null });
}

export function resetEditEnvironment() {
  emit({
    ...session,
    dialog: {
      message: "Replace your environment with the Harborline baseline? This can be undone.",
      confirm: "Reset",
      run: () => {
        const problem = environmentProblem(baseline);
        if (problem) {
          emit(toast(problem));
          return;
        }
        apply({ config: structuredClone(baseline) }, { selection: null, placing: null, moving: false });
      },
    },
  });
}

export function importEditEnvironment(config: EnvironmentConfig) {
  const problem = environmentProblem(config);
  if (problem) {
    emit(toast(problem));
    return;
  }
  apply({ config }, { selection: null, placing: null, moving: false });
}

export function adoptWorkplaceEnv(config: EnvironmentConfig) {
  if (session.dirty) {
    emit({ ...session, hydrated: true });
    return;
  }
  emit({ ...session, config, hydrated: true, past: [], future: [] });
}

export function markWorkplaceHydrated() {
  if (session.hydrated) return;
  emit({ ...session, hydrated: true });
}
