[technical-reviewer] verdict: PASS
commit: 02690b2bd3fed6216f467c2f043548e3a575a6a6

- components/visuals/service-dependencies-recovery.tsx: built on NetworkMap, branching layout in three zones, looping traffic, no step text or controls. Registered in registry.ts and embedded in Windows module 10 lesson on dependencies. Technically correct: the Print Spooler (Spooler) depends on RPCSS and HTTP; the SCM (services.exe) starts dependencies first, then the service; a crash triggers the recovery action (restart). Colours match the legend. Checks files untouched.
