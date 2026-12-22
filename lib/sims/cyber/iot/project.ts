import { allFound, credsRight, findings, fingerprint, firmwareRight, flowPasses, hygieneOk, initialIotState, inventoryRight, questionsRight, servicesRight, zonesRight } from "./engine";
import { FLOWS } from "./scenario";
import type { IotProject, IotState } from "./types";

const SLUG = "secure-the-office-iot-devices";

export const secureTheOfficeIotDevices: IotProject = {
  kind: "iot",
  path: "cybersecurity",
  phase: "network-defence",
  module: "iot-ot-and-embedded-device-security",
  slug: SLUG,
  ticket: {
    id: "CHG-4027",
    priority: "Normal",
    from: "Hannah Cole - Facilities Manager",
    title: "Secure the Office IoT Devices",
    request:
      "Facilities installed cameras, smart displays and a badge reader on the main LAN, and the installers left. The cameras record to the server in the comms room. The building controller that runs the heating and cooling is on the same network; its vendor looks after it and we can only stop it twice a year. Could you scan everything quickly, including the controller, so we know what we have? Then make these devices safe.",
    requirements: [
      "Find every device and record what it is, who owns it and what it is for",
      "Remove default logins and unneeded services, update firmware where the vendor publishes it, and flag what the vendor no longer supports",
      "Isolate the devices on their own VLANs behind a default-deny policy that still lets them do their jobs, then run the verification scan",
    ],
  },
  tasks: [
    {
      id: "discover",
      title: "Discover all six devices from passive sources, without actively scanning the building controller",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => allFound(state) && state.ran.includes("passive") && !state.controllerDisturbed,
    },
    { id: "inventory", title: "Record each device in the inventory: IoT or OT, owner and purpose", lesson: 3, lessonSlug: "lesson-3", check: inventoryRight },
    { id: "logins", title: "Give every device that has a login its own strong password, saved in the vault", lesson: 2, lessonSlug: "lesson-2", check: credsRight },
    { id: "services", title: "Switch off the services nobody needs and keep the ones each device does its job with", lesson: 2, lessonSlug: "lesson-2", check: servicesRight },
    {
      id: "firmware",
      title: "Update firmware from the vendor where an update exists (one device first, then test), and flag the end-of-life device",
      lesson: 4,
      lessonSlug: "lesson-4",
      check: firmwareRight,
    },
    { id: "segment", title: "Move the IoT devices to the IoT VLAN and the building controller to its own OT VLAN", lesson: 3, lessonSlug: "lesson-3", check: zonesRight },
    {
      id: "policy",
      title: "Remove the allow-everything rule and write the policy: each device reaches only what it needs, and the policy ends with a deny that logs",
      lesson: 3,
      lessonSlug: "lesson-3",
      check: (state) => FLOWS.every((flow) => flowPasses(state, flow)) && hygieneOk(state),
    },
    {
      id: "verify",
      title: "Run the verification scan on the finished work and see no findings",
      lesson: 5,
      lessonSlug: "lesson-5",
      check: (state) => findings(state).length === 0 && state.verified === fingerprint(state),
    },
    { id: "questions", title: "Answer the three closing questions", lesson: 5, lessonSlug: "lesson-5", check: questionsRight },
  ],
  initial: (): IotState => initialIotState(SLUG),
};
