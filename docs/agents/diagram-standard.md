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
  - `nodes`: each device with a glyph, a short label, and a `wide` and a `narrow` position.
  - `links`: the cables, with `wireless: true` for Wi-Fi.
  - `zones`: the shaded areas, `lan` (blue) or `internet` (purple).
  - `flows`: each kind of traffic: the devices it passes through in order, a colour, a legend label, `roundTrip` if a reply comes back, and a `delay` so flows start at different times.
- If the lesson needs something `NetworkMap` cannot show yet (a MAC table filling in, a packet being dropped at a firewall, headers being wrapped), extend `NetworkMap` in the same style rather than building a one-off form. Keep any new feature as a picture: a small table drawn next to the switch that fills in as frames pass, a red flash where a packet is blocked.
- For a lesson that is not about traffic (binary, subnet sizes, address types), still draw a picture that moves: address blocks as bars that split into subnets, bits as tiles that flip, on a loop. No text inputs.
- If a device drawing is missing, add it to `components/visuals/glyphs.tsx`.

## Checks before the pull request

- Technically correct: traffic takes the path it really would. Use documentation and private addresses only: 192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24, 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 2001:db8::/32, and example.com domains.
- Look at it at desktop width and at 375 px. No label overlaps a cable or another label, nothing scrolls sideways, and every label can be read without zooming.
- The `description` tells a screen reader user what the animation shows in one or two sentences.
- In the pull request, describe what the learner sees moving, and attach a screenshot if you can. If you could not open it in a browser, say so.
