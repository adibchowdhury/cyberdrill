import { connectToANewServer } from "./connect-to-a-new-server";
import { chooseARegionForANewApp } from "./choose-a-region-for-a-new-app";
import { estimateTheMonthlyCost } from "./estimate-the-monthly-cost";
import { explainTheAccessModel } from "./explain-the-access-model";
import { explainTheCloudToTheBoard } from "./explain-the-cloud-to-the-board";
import { listResourcesWithoutThePortal } from "./list-resources-without-the-portal";
import { mapWhoSecuresWhat } from "./map-who-secures-what";
import { setUpTheFirstSubscriptions } from "./set-up-the-first-subscriptions";
import { tidyAnUntaggedSubscription } from "./tidy-an-untagged-subscription";
import type { CloudProject } from "./types";

const projects: CloudProject[] = [explainTheCloudToTheBoard, chooseARegionForANewApp, mapWhoSecuresWhat, listResourcesWithoutThePortal, tidyAnUntaggedSubscription, connectToANewServer, estimateTheMonthlyCost, explainTheAccessModel, setUpTheFirstSubscriptions];

export function findCloudProject(path: string, phase: string, module: string, project: string) {
  return projects.find((item) => item.path === path && item.phase === phase && item.module === module && item.slug === project) ?? null;
}

export function allCloudProjects() {
  return projects;
}
