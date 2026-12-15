# Diagram standard

The owner's rule: every lesson gets **one animated diagram that explains the lesson by itself**. A learner should understand it at a glance, before reading any text. It should look exciting: a real network picture with traffic glowing as it moves, not a form, a table, a row of boxes or a wall of text.

The reference is `components/visuals/network-request-path.tsx` (Network module 1, lesson 1: "An office network at work"). Open it in a browser before building anything. Every new diagram should be at least that clear and that lively.

## What every diagram needs

1. **A real layout.** Draw it the way a network engineer sketches it on a whiteboard: devices spread out in two dimensions, grouped into shaded zones (the office network, the internet, a branch, a VLAN). Never a single straight line of devices.
2. **Constant, looping motion.** Traffic moves along the cables on its own as soon as the diagram is on screen, and keeps looping. Use a different colour for each kind of traffic, and show several at once when the lesson is about more than one.
3. **No step text and no side panels.** No "Step 3 of 11", no paragraph per step, no "Inside the packet" list. The lesson text does the explaining. The only words allowed are device labels, zone labels, short tags in the picture (such as "MAC table" or "TTL 2") and a legend of at most four short lines saying what each colour is.
4. **It sits on the page, centered, not in a card.** No border or filled box around the diagram, and the title, drawing and legend are centered. `NetworkMap` does this.
5. **Normal size, never jumbo.** About 750 px wide at most on desktop, with labels around 12 px. On phones, use a separate `narrow` layout (usually the internet at the top and the office below), never a shrunken copy of the desktop one.
6. **No buttons or controls.** No play, pause, next or replay. It stops for people who ask for reduced motion and pauses while off screen; `NetworkMap` does both.

## How to build it

- For anything on a network, use `NetworkMap` from `components/visuals/network-map.tsx`. Give it:
  - `nodes`: each device with a glyph, a short label, an optional `detail` line (an address, a job), and a `wide` and a `narrow` position.
  - `links`: the cables. `kind` is `wireless`, `wan` or `fiber`; `label` puts a short note on the cable.
  - `zones`: the shaded areas: `lan`, `lan2`, `internet`, `wan` or `closet`.
  - `flows`: each kind of traffic: the devices it passes through in order, a colour, a legend label, and `at` (seconds into the loop). `roundTrip` sends a reply back, `drop` blocks it at the last device with a red cross, `count` sends a burst, `text` numbers the packet, `quiet` skips the arrival flash.
  - `tags`: short pills next to a device, optionally shown only from `from` to `to` seconds.
  - `tables`: a small table drawn next to a device whose rows fill in over time (a MAC table, an ARP cache, a routing table, a trace).
- For a lesson that is not a map (layers, headers, binary, subnet sizes), build the picture from the pieces in `components/visuals/anim.tsx`: `AnimatedFigure`, `Device`, `Packet`, `Pulse`, `Cross`, `Show`, `Glow`, `Tag` and `Label`. `components/visuals/address-grid.tsx` draws the 256 addresses of a /24 for subnetting pictures. It must still move on a loop. No text inputs.
- Every module from 1 to 8 of the Network Engineering path has examples of both kinds: copy the closest one.
- If a device drawing is missing, add it to `components/visuals/glyphs.tsx`.

## Checks before the pull request

Two automatic checks enforce this standard, and CI runs both on every pull request:

- `npm run test:diagrams` (`lib/visuals/run-diagram-checks.ts`) reads the code: every diagram is built on `AnimatedFigure` or `NetworkMap`, has no buttons, inputs, click handlers or step state, has a `wide` layout within 800 x 520 and a `narrow` layout within 360 wide, has a description, uses only allowed addresses, and is registered and embedded in a lesson.
- `e2e/diagrams.spec.ts` opens every diagram lesson at 1280 px and 375 px and fails if labels overlap, text falls outside the drawing, or the page scrolls sideways.

Fix the diagram, never the checks. Changing either check needs the owner's approval. The checks cannot judge whether a diagram is clear or correct, so also:

- Technically correct: traffic takes the path it really would. Use documentation and private addresses only: 192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24, 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 2001:db8::/32, and example.com domains.
- Look at it at desktop width and at 375 px. No label overlaps a cable or another label, nothing scrolls sideways, and every label can be read without zooming.
- The `description` tells a screen reader user what the animation shows in one or two sentences.
- In the pull request, describe what the learner sees moving, and attach a screenshot if you can. If you could not open it in a browser, say so.
