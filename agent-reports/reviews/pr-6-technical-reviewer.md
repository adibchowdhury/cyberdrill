[technical-reviewer] verdict: PASS
commit: bcce403e76e5c5e9f30b36b0f5e5adfe7a3077ec

TCP three-way handshake visual (Network module 8, lesson 3).

- Registered as `tcp-handshake` in `components/visuals/registry.ts`; the id matches `{{visual:tcp-handshake}}` already in `content/lessons/network-engineering/08-essential-protocols-and-ports.md`. Imports (`ChoiceButton`, `Detail`, `StepControls`, `VisualFrame`) all exist in `components/visuals/frame.tsx`.
- Accuracy: SYN -> SYN-ACK -> ACK with SYN-SENT / SYN-RECEIVED / ESTABLISHED states is correct. Closed port answering with RST (connection refused, fast failure) versus silent drop causing SYN retries with growing waits and a timeout is correct and the diagnosis advice is sound. Graceful close uses FIN.
- Non-blocking note: the close is simplified (no FIN-ACK exchange or TIME-WAIT); the text says "later sends its own FIN", which is acceptable for a beginner visual.
