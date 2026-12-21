import { mapHowDataMovesInAnOffice } from "./map-how-data-moves-in-an-office";
import { subnetAGrowingCompany } from "./subnet-a-growing-company";
import type { BuilderProject } from "./types";

export const builderProjects: BuilderProject[] = [mapHowDataMovesInAnOffice, subnetAGrowingCompany];

export function findBuilderProject(path: string, module: string, project: string) {
  if (path !== "network-engineering") return null;
  return builderProjects.find((item) => item.module === module && item.slug === project) ?? null;
}
