"use client";

import { useState } from "react";
import { buttonClass, Detail, VisualFrame } from "@/components/visuals/frame";

const tests = [
  {
    prompt: "Link light on?",
    layer: "Layer 1",
    no: "Layer 1: unplugged cable.",
    yes: "",
  },
  {
    prompt: "Has an IP from DHCP?",
    layer: "Layers 2 and 3",
    no: "No address from DHCP. Check the VLAN, DHCP, and the link.",
    yes: "",
  },
  {
    prompt: "Can ping the gateway?",
    layer: "Layer 3",
    no: "Cannot ping the gateway. Check the IP, mask, default gateway, and ARP for the gateway.",
    yes: "",
  },
  {
    prompt: "Can ping 8.8.8.8?",
    layer: "Layer 3",
    no: "The gateway answers, but 8.8.8.8 does not. Check routing and the path beyond the gateway.",
    yes: "",
  },
  {
    prompt: "Does nslookup resolve the name?",
    layer: "Layer 7",
    no: "Pings to 8.8.8.8 work, but the name does not resolve. The problem is DNS.",
    yes: "",
  },
  {
    prompt: "Does the site load?",
    layer: "Layer 7",
    no: "The name resolves, but the site does not load. Check the service and whether the port is reachable.",
    yes: "The site loads. The path through these layers is working.",
  },
];

export function LayerTroubleshooting() {
  const [index, setIndex] = useState(0);
  const [stopped, setStopped] = useState<string | null>(null);
  const test = tests[index];
  const done = stopped !== null;

  function answer(yes: boolean) {
    if (done) return;
    if (!yes) {
      setStopped(test.no);
      return;
    }
    if (index === tests.length - 1) {
      setStopped(test.yes);
      return;
    }
    setIndex((value) => value + 1);
  }

  return (
    <VisualFrame
      title="Find the failing layer"
      caption="Work bottom-up. A failed test stops you on the layer that broke."
      description="An interactive troubleshooter for a user who cannot open a website. At each layer you answer yes or no. A no answer stops on the failing layer and names the likely cause."
    >
      <p className="text-sm font-medium text-foreground">A user cannot open a website.</p>
      <ol className="mt-3 grid gap-1">
        {tests.map((item, itemIndex) => {
          const state = itemIndex < index || (done && itemIndex === index) ? "done" : itemIndex === index && !done ? "current" : "waiting";
          return (
            <li
              key={item.prompt}
              className={`rounded-md border px-3 py-2 text-[13px] ${
                state === "current" ? "border-accent bg-selected text-foreground" : "border-line text-muted"
              }`}
              aria-current={state === "current" ? "step" : undefined}
            >
              <span className="font-semibold text-foreground">{item.layer}.</span> {item.prompt}
            </li>
          );
        })}
      </ol>
      {done ? (
        <div className="mt-3 grid gap-2">
          <Detail tone={stopped === tests[tests.length - 1].yes ? "success" : "danger"}>{stopped}</Detail>
          <button
            type="button"
            className={buttonClass}
            onClick={() => {
              setIndex(0);
              setStopped(null);
            }}
          >
            Start over
          </button>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={buttonClass} onClick={() => answer(true)}>
            Yes
          </button>
          <button type="button" className={buttonClass} onClick={() => answer(false)}>
            No
          </button>
        </div>
      )}
    </VisualFrame>
  );
}
