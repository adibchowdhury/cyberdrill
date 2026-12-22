import { ASSET_IDS } from "./scenario";
import { allTasksDone, assetProtected, assetsRead, findingsRight, hasDetective, initialState, layersCovered, tagsCorrect } from "./engine";
import type { OfficeProject } from "./types";

export const explainSecurityToANewHire: OfficeProject = {
  kind: "office",
  path: "cybersecurity",
  phase: "security-foundations",
  module: "what-cybersecurity-is",
  slug: "explain-security-to-a-new-hire",
  ticket: {
    id: "REQ-4001",
    priority: "Normal",
    from: "Dana Whitfield - HR Manager",
    title: "Show the new starters what we protect",
    request:
      "Our new starters ask why we fuss about security. Walk the office, find what we protect and what is wrong with how we protect it today, then put the right safeguards in place so I can show them the result.",
    requirements: [
      "Tag each of the three assets with the property that matters most for it",
      "Find the weaknesses and the threat in the office",
      "Protect each asset, in layers, with a way to notice trouble",
    ],
  },
  tasks: [
    {
      id: "cia",
      title: "Read the three assets and tag the CIA property that matters most for each",
      lesson: 2,
      lessonSlug: "lesson-2",
      hint: "Open each asset and read it closely. Ask what would hurt most if it went wrong: someone seeing it, someone changing it, or nobody being able to use it. Then drag a tag from the tray onto the matching asset.",
      check: (state) => assetsRead(state) && tagsCorrect(state),
    },
    {
      id: "findings",
      title: "Log the three weaknesses and the one threat you can see in the office",
      lesson: 3,
      lessonSlug: "lesson-3",
      hint: "Click things in the office and read them. A weakness is something that could be misused. A threat is something or someone that could cause harm. Some objects are just furniture, and the assets themselves are things to protect.",
      check: (state) => findingsRight(state),
    },
    {
      id: "protect",
      title: "Protect each asset with a control that fits it",
      lesson: 4,
      lessonSlug: "lesson-4",
      hint: "Each asset has a weak point you found. Pick the control from the tray that closes that gap, then drop it on the asset it protects. Controls only work where they can act.",
      check: (state) => ASSET_IDS.every((id) => assetProtected(state, id)),
    },
    {
      id: "layers",
      title: "Use three different layers and include a control that detects",
      lesson: 4,
      lessonSlug: "lesson-4",
      hint: "Locks and doors, firewalls and software, and what people are taught are different layers. And something that only stops problems will not tell you when one got through.",
      check: (state) => layersCovered(state).length >= 3 && hasDetective(state),
    },
    {
      id: "report",
      title: "Download the report for Dana",
      lesson: 5,
      lessonSlug: "lesson-5",
      hint: "Once every task above is ticked, the report button unlocks. It is built from what you did in the office.",
      check: (state) => state.reportDownloaded && allTasksDone(explainSecurityToANewHire, state),
    },
  ],
  initial: () => initialState("explain-security-to-a-new-hire"),
};
