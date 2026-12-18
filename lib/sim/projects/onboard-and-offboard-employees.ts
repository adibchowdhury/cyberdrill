import { domainDn, objectsOf } from "../adadmin";
import { STAFF_DOMAIN, staffDomainController } from "../machines/staff-domain-controller";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

const BASE = domainDn(STAFF_DOMAIN);
export const STAFF_OU = `OU=Staff,OU=Harborline,${BASE}`;
export const DISABLED_OU = `OU=Disabled,OU=Harborline,${BASE}`;

const NEW_HIRES: Array<{ sam: string; group: string }> = [
  { sam: "aali", group: "Finance" },
  { sam: "bgarcia", group: "Marketing" },
  { sam: "cwu", group: "Shipping" },
];

function objects(state: MachineState) {
  return state.directory?.forest ? objectsOf(state) : null;
}

export const onboardAndOffboardEmployees: SimProject = {
  path: "windows-administration",
  phase: "windows-server-infrastructure",
  module: "active-directory-administration",
  slug: "onboard-and-offboard-employees",
  machine: staffDomainController,
  ticket: {
    id: "REQ-2024",
    priority: "Normal",
    from: "Grace Kim, Office Manager",
    title: "Onboard three new hires and offboard Tom Brooks",
    request: `Three people start today and Tom from Shipping left yesterday. Set up the new hires and remove Tom's access. You are signed in to HQ-DC01 for harborline.local. The staff accounts live in ${STAFF_OU}, the department groups (Finance, Marketing, Shipping) and the HelpDesk group already exist, and the Disabled OU does not exist yet. New hires: Amira Ali (aali, Finance), Bruno Garcia (bgarcia, Marketing) and Chen Wu (cwu, Shipping). Give each a temporary password that meets the domain's complexity rules and make them change it at first sign-in. Do the work in PowerShell with the AD cmdlets. This simulation has no Active Directory Users and Computers window. To delegate, use dsacls in PowerShell or cmd.`,
    access: { username: "Administrator", password: staffDomainController.administratorPassword },
    requirements: [
      "New users in OU=Staff,OU=Harborline: aali (Finance), bgarcia (Marketing), cwu (Shipping)",
      "Add each to their department group",
      "tbrooks disabled, removed from all groups, moved to OU=Disabled",
      "Help desk group can reset passwords in OU=Staff",
      "Changes done with PowerShell where possible",
    ],
  },
  tasks: [
    {
      id: "disabled-ou",
      title: "Create OU=Disabled under OU=Harborline",
      lessonSlug: "lesson-2",
      check: (state) => Boolean(objects(state)?.ous.some((ou) => ou.toLowerCase() === DISABLED_OU.toLowerCase())),
    },
    {
      id: "users",
      title: "Create aali, bgarcia and cwu in OU=Staff, enabled",
      lessonSlug: "lesson-3",
      check: (state) => {
        const o = objects(state);
        return Boolean(o) && NEW_HIRES.every((hire) => o!.users.some((user) => user.sam.toLowerCase() === hire.sam && user.parent.toLowerCase() === STAFF_OU.toLowerCase() && user.enabled));
      },
    },
    {
      id: "groups",
      title: "Put each new hire in only their department group",
      lessonSlug: "lesson-4",
      check: (state) => {
        const o = objects(state);
        return (
          Boolean(o) &&
          NEW_HIRES.every((hire) => {
            const user = o!.users.find((item) => item.sam.toLowerCase() === hire.sam);
            return Boolean(user) && user!.memberOf.length === 1 && user!.memberOf[0].toLowerCase() === hire.group.toLowerCase();
          })
        );
      },
    },
    {
      id: "leaver",
      title: "Disable tbrooks, remove him from every group and move him to OU=Disabled",
      lessonSlug: "lesson-3",
      check: (state) => {
        const user = objects(state)?.users.find((item) => item.sam.toLowerCase() === "tbrooks");
        return Boolean(user && !user.enabled && user.memberOf.length === 0 && user.parent.toLowerCase() === DISABLED_OU.toLowerCase());
      },
    },
    {
      id: "delegate",
      title: "Let HelpDesk reset passwords on user accounts in OU=Staff, and nothing more",
      lessonSlug: "lesson-5",
      check: (state) => {
        const entries = objects(state)?.acls.find((acl) => acl.target.toLowerCase() === STAFF_OU.toLowerCase())?.entries.filter((entry) => entry.principal.toLowerCase() === "harborline\\helpdesk") ?? [];
        const resets = entries.some((entry) => entry.permissions.includes("CA") && entry.objectType.toLowerCase() === "reset password" && (entry.inherit === "S" || entry.inherit === "T") && (entry.inheritedType === "" || entry.inheritedType.toLowerCase() === "user"));
        const broad = entries.some((entry) => entry.permissions.some((code) => ["GA", "WD", "WO", "SD", "GW"].includes(code)) || (entry.permissions.includes("CA") && entry.objectType === ""));
        return resets && !broad;
      },
    },
  ],
};
