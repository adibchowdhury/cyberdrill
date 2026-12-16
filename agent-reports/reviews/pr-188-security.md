[security] verdict: PASS
commit: 88c2ab62b65d8b3d97bb078b3127e8265d71d39c

Simulator only (lib/sim/*, backlog tick, curriculum JSON one-line change). New PowerShell script interpreter in lib/sim/script.ts is a pure in-browser parser with no eval/new Function, fetch, DOM, storage or env use; execution has a step budget (20000) so a learner loop cannot hang the tab; the only dynamic RegExp is built from fixed parameter names, not user input. No dangerouslySetInnerHTML or links. No protected files, no new dependencies.
