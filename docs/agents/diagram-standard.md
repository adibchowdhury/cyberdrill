# Diagram standard

The owner's rule: a lesson diagram is a **picture you watch**, not a form you fill in. A learner should understand it before reading a word of the caption: devices on a network, cables between them, and traffic visibly moving.

The reference is `components/visuals/network-request-path.tsx` (Network module 1, lesson 1). Open it in a browser and step through it before building anything. Every new diagram should be at least that clear.

## What every diagram needs

1. **A drawing.** Devices, cables, packets, frames, address blocks, layers: real shapes on a canvas, laid out the way an engineer would sketch it on a whiteboard. A grid of icon cards, a table or a row of text inputs is not a diagram.
2. **Something that moves or changes.** Traffic travels along the cables, a table fills in, a field changes colour. The learner presses Play or Next and watches it happen.
3. **One idea per step.** Each step has a short title and two or three plain sentences: what this device did, and why.
4. **Show what changed.** When a header, address or table entry changes, show its new value and highlight that it changed. This is where the learning is.
5. **It sits on the page, not in a card.** No border or filled box around the diagram or its panels: the page should read like a textbook, not a stack of blocks. `NetworkScene` does this; for other diagrams pass `plain` to `VisualFrame`.
6. **Normal size, never jumbo.** Draw at the size it is shown: about 600 px wide at most on desktop, with 12 px labels. Do not let a small drawing stretch to fill the page (`NetworkScene` caps the drawing at its viewBox width).
7. **Inputs are optional extras.** A calculator or text field may come after the picture, never instead of it. Default values must already show a good example, so the learner sees something meaningful without typing.

## How to build it

- For anything that crosses a network (requests, ARP, DHCP, DNS, NAT, routing, switching, handshakes, traceroute), use `NetworkScene` from `components/visuals/scene.tsx`. Give it:
  - `nodes`: each device with a glyph, a label, an optional detail line (such as its IP) and two positions: `wide` for desktop and `narrow` for phones. On phones, wrap the devices into two or three rows instead of shrinking one long row.
  - `links`: the cables. Use `dashed` for a path across the internet.
  - `steps`: where the packet is (`at`), where it came from (`from`), the words on the packet, its colour (`request`, `reply` or `blocked`), the title and text, and `fields` for what is inside the packet, with `changed: true` on anything that changed at that hop.
- For something that is not a network path (binary, subnet blocks, the OSI layers, a frame's fields), draw it as SVG in the same style: shapes on the `surface` card, `accent` for what is active, `muted` for the rest, `primary` blue and `success` green for the two sides of an exchange. Use the controls and the step panel the scene uses, so every diagram works the same way.
- If a diagram needs a device drawing that does not exist, add it to `components/visuals/glyphs.tsx`.

## Checks before the pull request

- Technically correct. Use documentation and private addresses only: 192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24, 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 2001:db8::/32, and example.com domains.
- Look at it in a browser at desktop width and at 375 px. No text overlaps, nothing scrolls sideways, and every label is readable without zooming.
- Works with the keyboard, has an `aria-live` step panel and a one- or two-sentence `description` for screen readers, and respects `prefers-reduced-motion` (the scene does this for you).
- In the pull request, describe what the learner watches, step by step, and attach a screenshot if you can take one. If you could not open it in a browser, say so.
