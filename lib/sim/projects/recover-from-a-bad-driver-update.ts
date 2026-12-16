import { BAD_NET_DRIVER, GOOD_NET_DRIVER, shippingPc } from "../machines/shipping-pc";
import { networkDevice, networkDown, packageOf, windowsUpdateDriversExcluded } from "../drivers";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

function usesGoodDriver(state: MachineState) {
  const device = networkDevice(state);
  return Boolean(device && device.driver === GOOD_NET_DRIVER && !networkDown(state));
}

export const recoverFromABadDriverUpdate: SimProject = {
  path: "windows-administration",
  phase: "core-systems-administration",
  module: "driver-management",
  slug: "recover-from-a-bad-driver-update",
  machine: shippingPc,
  ticket: {
    id: "INC-2015",
    priority: "High",
    from: "Sam Ortiz, Warehouse Supervisor",
    title: "Shipping PC has no network after last night's updates",
    request: "After last night's updates, the shipping PC (WH-SHIP01) has no network. The network card shows a warning in Device Manager. Use PowerShell or the command prompt: PnPUtil, Get-PnpDevice and driverquery all work here.",
    access: { username: "Administrator", password: shippingPc.administratorPassword },
    requirements: [
      "Restore network connectivity",
      "Identify the driver that changed",
      "Roll back to the working driver",
      "Prevent the bad driver from reinstalling",
      "Confirm connectivity",
    ],
  },
  tasks: [
    {
      id: "find",
      title: "Find the problem device",
      lessonSlug: "lesson-1",
      check: (state) => Boolean(state.drivers?.looked.devices),
    },
    {
      id: "version",
      title: "Check the driver version and date",
      lessonSlug: "lesson-2",
      check: (state) => Boolean(state.drivers?.looked.versions),
    },
    {
      id: "store",
      title: "Inspect the driver store with PnPUtil",
      lessonSlug: "lesson-3",
      check: (state) => Boolean(state.drivers?.looked.store),
    },
    {
      id: "rollback",
      title: "Roll back to the working driver",
      lessonSlug: "lesson-4",
      check: (state) => usesGoodDriver(state) && !packageOf(state, BAD_NET_DRIVER),
    },
    {
      id: "block",
      title: "Stop Windows Update installing drivers again",
      lessonSlug: "lesson-4",
      check: (state) => windowsUpdateDriversExcluded(state),
    },
    {
      id: "signing",
      title: "Verify the restored driver is signed",
      lessonSlug: "lesson-5",
      check: (state) => usesGoodDriver(state) && Boolean(state.drivers?.signingChecked),
    },
  ],
};
