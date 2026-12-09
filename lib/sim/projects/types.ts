import type { MachineState } from "../types";

export type MachineDefinition = {
  id: string;
  wallpaper: string;
  administratorPassword: string;
  create: () => MachineState;
};

export type ProjectTask = {
  id: string;
  title: string;
  lessonSlug: string;
  check: (state: MachineState) => boolean;
};

export type ProjectTicket = {
  id: string;
  priority: string;
  from: string;
  title: string;
  request: string;
  access: { username: string; password: string };
  requirements: string[];
};

export type SimProject = {
  path: string;
  phase: string;
  module: string;
  slug: string;
  machine: MachineDefinition;
  ticket: ProjectTicket;
  tasks: ProjectTask[];
};
