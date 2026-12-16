[qa-reviewer] verdict: PASS
commit: 28d22aa7c85657daf5b707571f4113940b33200d

CI passed. Only files a curriculum developer may change (diagram component, registry line, lesson markdown). The new id file-in-use-handle is registered and the lesson references it once. The component reuses NetworkMap, which supplies title/description (accessible name) and the existing reduced-motion handling. Narrow and wide layouts are both defined. Diagram standard step runs inside CI and passed; no changes to the diagram checks or e2e/diagrams.spec.ts.
