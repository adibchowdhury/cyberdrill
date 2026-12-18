import { readFile } from "../fs";
import type { MachineState } from "../types";

/** Contents of ~/sysinfo.txt, or an empty string when the file does not exist. */
export function HOME_FILE(state: MachineState) {
  return readFile(state, `/home/${state.user}/sysinfo.txt`) ?? "";
}
