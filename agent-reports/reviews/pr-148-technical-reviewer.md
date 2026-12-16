[technical-reviewer] verdict: CHANGES NEEDED
commit: 82932d2e70d57c0b1011579b2334ed37c289e2d6

- components/visuals/dhcp-dora.tsx: in the wide layout all three devices (laptop, switch, DHCP server) sit on one line at y=170, a straight row of devices. docs/agents/diagram-standard.md requires a real two-dimensional layout, never a single straight line. Fix: give the wide layout a real shape, for example the laptop and a second client on one side of the switch, the DHCP server above or below the switch and a router/gateway (10.0.10.1) on the other side, so the gateway shown in the laptop settings is in the picture.
- Everything else is correct: DORA order, Discover and Request as broadcasts, Offer 10.0.10.57 from 10.0.10.2, lease and settings table, NetworkMap use, narrow layout, loop and tag timing. Registry entry and {{visual:dhcp-dora}} in module 10 (DHCP) are fine; no diagram-check files changed.
