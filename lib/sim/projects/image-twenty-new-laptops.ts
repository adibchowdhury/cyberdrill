import { featureInstalled, wdsRunning } from "../deploy";
import { deploymentServer } from "../machines/deployment-server";
import type { MachineState } from "../types";
import type { SimProject } from "./types";

// WDS is set up: role installed, image store off the system drive, service running, PXE answering clients.
function wdsOk(state: MachineState) {
  const wds = state.deploy?.wds;
  return Boolean(wds) && featureInstalled(state, "WDS") && wds!.initialized && !/^c:/i.test(wds!.remInst) && wdsRunning(state) && wds!.answerClients === "All";
}

function bootOk(state: MachineState) {
  return (state.deploy?.wds.bootImages.length ?? 0) > 0;
}

function syspreppedOk(state: MachineState) {
  const reference = state.deploy?.reference;
  return Boolean(reference?.generalized) && !reference!.bootedSinceSysprep;
}

// The install image the laptops use: captured from the reference computer after Sysprep, with the standard apps.
function standard(state: MachineState) {
  return state.deploy?.wds.installImages.filter((item) => item.image.source === state.deploy!.reference.name && item.image.generalized && item.image.apps.length > 0).pop();
}

function captureOk(state: MachineState) {
  return Boolean(standard(state));
}

function updatesOk(state: MachineState) {
  const image = standard(state);
  return Boolean(image) && image!.image.updates.length > 0;
}

function deployedOk(state: MachineState) {
  const deployed = state.deploy?.laptop?.deployed;
  const image = standard(state);
  return Boolean(deployed) && Boolean(image) && deployed!.source === state.deploy!.reference.name && deployed!.generalized && deployed!.updates.length > 0;
}

export const imageTwentyNewLaptops: SimProject = {
  path: "windows-administration",
  phase: "windows-server-infrastructure",
  module: "windows-deployment",
  slug: "image-twenty-new-laptops",
  machine: deploymentServer,
  ticket: {
    id: "REQ-2034",
    priority: "High",
    from: "Dev Patel, IT Manager",
    title: "Twenty laptops arrive tomorrow",
    request: `Twenty laptops arrive tomorrow. Build our standard image and deploy it over the network. You are signed in to HQ-DEP01, a harborline.local member server with no Windows Deployment Services yet. D: is the data volume (D:\\Images, D:\\Updates, D:\\Drivers), E: is the Windows installation media (E:\\sources\\boot.wim and install.wim), and R: is the system disk of the reference computer HQ-REF01, already built with our standard apps but no updates and not yet generalized. TEST-LT01 is a blank test laptop. Install WDS with its management tools, initialize it with an image store on D:, start the WDSServer service and make PXE answer all clients (wdsutil /Set-Server /AnswerClients:All). Add the boot image and a standard install image. Generalize HQ-REF01 with its own copy of Sysprep (R:\\Windows\\System32\\Sysprep\\sysprep.exe /generalize /oobe /shutdown), capture R:\\ to a WIM in D:\\Images with DISM, add the update in D:\\Updates to the image (mount it, add the package, unmount with commit) and import the captured image into WDS. Finish by starting TEST-LT01 with Start-VM -Name TEST-LT01 so it installs from the network. (The simulator has no WDS console, no Windows Configuration Designer and no real network boot; Start-VM stands in for pressing F12 on the laptop, and DHCP for the PXE client is assumed to be working.)`,
    access: { username: "Administrator", password: deploymentServer.administratorPassword },
    requirements: [
      "WDS on HQ-DEP01 with PXE enabled",
      "Reference image captured after Sysprep",
      "Image includes standard apps and updates",
      "Boot and install images added",
      "Deploy to a test laptop over PXE",
    ],
  },
  tasks: [
    { id: "wds", title: "Install WDS, initialize it off the system drive, start the service and answer PXE clients", lessonSlug: "lesson-1", check: wdsOk },
    { id: "boot", title: "Add a boot image to WDS", lessonSlug: "lesson-1", check: bootOk },
    { id: "sysprep", title: "Generalize the reference computer HQ-REF01 with Sysprep", lessonSlug: "lesson-3", check: syspreppedOk },
    { id: "capture", title: "Capture HQ-REF01 after Sysprep and add the image to WDS", lessonSlug: "lesson-2", check: captureOk },
    { id: "updates", title: "Add the update to the standard image with DISM and commit it", lessonSlug: "lesson-4", check: updatesOk },
    { id: "deploy", title: "Start TEST-LT01 over PXE and install the standard image", lessonSlug: "lesson-1", check: deployedOk },
  ],
};
