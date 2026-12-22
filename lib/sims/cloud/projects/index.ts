import { connectToANewServer } from "./connect-to-a-new-server";
import { chooseARegionForANewApp } from "./choose-a-region-for-a-new-app";
import { estimateTheMonthlyCost } from "./estimate-the-monthly-cost";
import { explainTheAccessModel } from "./explain-the-access-model";
import { explainTheCloudToTheBoard } from "./explain-the-cloud-to-the-board";
import { fixExcessPermissions } from "./fix-excess-permissions";
import { listResourcesWithoutThePortal } from "./list-resources-without-the-portal";
import { fixAUserWhoCannotSignIn } from "./fix-a-user-who-cannot-sign-in";
import { lockDownTheAwsRootAccount } from "./lock-down-the-aws-root-account";
import { mapWhoSecuresWhat } from "./map-who-secures-what";
import { onboardTheNewStarters } from "./onboard-the-new-starters";
import { tidyAnUntaggedSubscription } from "./tidy-an-untagged-subscription";
import { removeAPasswordFromAScript } from "./remove-a-password-from-a-script";
import { requireMfaForAdmins } from "./require-mfa-for-admins";
import { replaceStandingAdminRights } from "./replace-standing-admin-rights";
import type { CloudProject } from "./types";

const projects: CloudProject[] = [explainTheCloudToTheBoard, chooseARegionForANewApp, mapWhoSecuresWhat, listResourcesWithoutThePortal, tidyAnUntaggedSubscription, connectToANewServer, estimateTheMonthlyCost, explainTheAccessModel, onboardTheNewStarters, fixExcessPermissions, lockDownTheAwsRootAccount, requireMfaForAdmins, removeAPasswordFromAScript, replaceStandingAdminRights, fixAUserWhoCannotSignIn];

export function findCloudProject(path: string, phase: string, module: string, project: string) {
  return projects.find((item) => item.path === path && item.phase === phase && item.module === module && item.slug === project) ?? null;
}

export function allCloudProjects() {
  return projects;
}
