import type { BuildingConfig } from "@/lib/workplace/types";

export const building: BuildingConfig = {
  site: { min: [-28, -20], max: [52, 40] },
  apron: 1.5,
  wallHeight: 3.5,
  wallThick: 0.3,
  cutHeight: 0.4,
  mullionSpacing: 1.5,
};

export const SITE_CENTER: [number, number] = [
  (building.site.min[0] + building.site.max[0]) / 2,
  (building.site.min[1] + building.site.max[1]) / 2,
];
