import { itemsIn, placeItem, removeItem } from "../../../scenes/iso";
import { ASSET_ANSWER, ASSET_IDS, ASSET_TAG_SLOTS, CONTROLS, INSPECT, OFFICE_SCENE, THREATS, VULNERABILITIES, controlInfo, itemInfo } from "./scenario";
import type { CiaTag } from "./scenario";
import { OFFICE_STATE_VERSION } from "./types";
import type { OfficeAction, OfficeProject, OfficeState } from "./types";

export function initialState(project: string): OfficeState {
  return { version: OFFICE_STATE_VERSION, project, placements: {}, inspected: [], logged: {}, reportDownloaded: false, completedAt: null };
}

const slotOf = (id: string) => OFFICE_SCENE.slots.find((slot) => slot.id === id);

/** Pure: returns a new state. An action that cannot apply (a full slot, a wrong kind) returns the state unchanged. */
export function applyAction(definition: OfficeProject, state: OfficeState, action: OfficeAction): OfficeState {
  let next = state;
  switch (action.type) {
    case "inspect": {
      if (!INSPECT[action.id] || state.inspected.includes(action.id)) return state;
      next = { ...state, inspected: [...state.inspected, action.id] };
      break;
    }
    case "place": {
      const item = itemInfo(action.item);
      if (!item) return state;
      const result = placeItem(state.placements, item, slotOf(action.slot));
      if (result.error) return state;
      next = { ...state, placements: result.placements };
      break;
    }
    case "unplace":
      next = { ...state, placements: removeItem(state.placements, action.item) };
      break;
    case "log": {
      // A finding can only be logged on something the learner has opened and read.
      if (!state.inspected.includes(action.id)) return state;
      next = { ...state, logged: { ...state.logged, [action.id]: action.kind } };
      break;
    }
    case "unlog": {
      const logged = { ...state.logged };
      delete logged[action.id];
      next = { ...state, logged };
      break;
    }
    case "report.download":
      if (!allTasksDone(definition, state)) return state;
      next = { ...state, reportDownloaded: true, completedAt: state.completedAt ?? action.at };
      break;
    case "reset":
      return definition.initial();
  }
  return next;
}

export const allTasksDone = (definition: OfficeProject, state: OfficeState) => definition.tasks.slice(0, -1).every((task) => task.check(state));

/** The CIA tag the learner put on an asset, if any. */
export function tagOn(state: OfficeState, assetId: string): CiaTag | null {
  const [item] = itemsIn(state.placements, ASSET_TAG_SLOTS[assetId]);
  return item ? (item.replace("tag-", "") as CiaTag) : null;
}

export const tagsCorrect = (state: OfficeState) => ASSET_IDS.every((id) => tagOn(state, id) === ASSET_ANSWER[id]);
export const assetsRead = (state: OfficeState) => ASSET_IDS.every((id) => state.inspected.includes(id));

/** Controls that sit in a slot they work in. */
export function workingControls(state: OfficeState) {
  return Object.entries(state.placements)
    .map(([item, slot]) => ({ info: controlInfo(item), slot }))
    .filter((entry) => entry.info && entry.info.slots.includes(entry.slot))
    .map((entry) => entry.info!);
}

export function assetProtected(state: OfficeState, assetId: string) {
  return workingControls(state).some((control) => control.protects === assetId);
}

export const layersCovered = (state: OfficeState) => [...new Set(workingControls(state).map((control) => control.layer))];
export const hasDetective = (state: OfficeState) => workingControls(state).some((control) => control.role === "detective");

export function findingsRight(state: OfficeState) {
  const logged = Object.entries(state.logged);
  const vulns = logged.filter(([, kind]) => kind === "vulnerability").map(([id]) => id);
  const threats = logged.filter(([, kind]) => kind === "threat").map(([id]) => id);
  return (
    VULNERABILITIES.every((id) => vulns.includes(id)) &&
    vulns.length === VULNERABILITIES.length &&
    THREATS.every((id) => threats.includes(id)) &&
    threats.length === THREATS.length
  );
}

export type Note = { id: string; text: string };

/** Gentle corrections computed from what is in the scene. They never say what the answer is. */
export function notes(state: OfficeState): Note[] {
  const out: Note[] = [];
  for (const assetId of ASSET_IDS) {
    const tag = tagOn(state, assetId);
    if (tag && tag !== ASSET_ANSWER[assetId]) {
      out.push({ id: `tag-${assetId}`, text: `${INSPECT[assetId].title.split(" (")[0]}: that tag is not the best fit yet. Read what would hurt most if things went wrong there, and whether secrecy, accuracy or uptime is the worry.` });
    }
  }
  for (const [id, kind] of Object.entries(state.logged)) {
    const truth = (kind === "vulnerability" ? VULNERABILITIES : THREATS) as readonly string[];
    if (!truth.includes(id)) {
      const asset = (ASSET_IDS as readonly string[]).includes(id);
      out.push({
        id: `log-${id}`,
        text: asset
          ? `${INSPECT[id].title.split(" (")[0]} is an asset, something to protect. A weakness or a source of harm is something you found around it.`
          : `${INSPECT[id].title}: nothing here is a ${kind}. Keep looking at what could be misused or what could cause harm.`,
      });
    }
  }
  for (const [item, slot] of Object.entries(state.placements)) {
    const info = controlInfo(item);
    if (info && !info.slots.includes(slot)) {
      out.push({ id: `ctl-${item}`, text: `${info.name} does not do anything at ${slotOf(slot)?.label.toLowerCase()}. Think about what it needs to act on.` });
    }
  }
  if (workingControls(state).length >= 4 && !hasDetective(state)) {
    out.push({ id: "no-detective", text: "Everything you have placed tries to stop something. Nothing would tell you when something got through." });
  }
  const layers = layersCovered(state);
  if (workingControls(state).length >= 4 && layers.length < 3) {
    out.push({ id: "one-layer", text: "Your controls sit in too few layers. If one layer fails for a reason, the same reason should not defeat the others." });
  }
  return out;
}

/** What each placed control does, for the scene's log. */
export const effectsOf = (state: OfficeState) => workingControls(state).map((control) => ({ id: control.id, text: control.effect }));
export const allControlIds = CONTROLS.map((control) => control.id);
