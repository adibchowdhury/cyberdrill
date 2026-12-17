[qa-reviewer] verdict: PASS
commit: 0385c7e2c5bd0d5c86ad15b204d8803dd1e0a983

- CI passed, including the Diagram standard step. Rules: branch, title, base, description, three files all allowed for the lesson-writer; no change to the diagram checks or e2e spec.
- Diagram id driver-store-rollback is registered and used once in lesson 4; the component uses the shared NetworkMap with a title and a text description (reduced motion is handled by NetworkMap).
- Nit, no change required: the description says a 16 s loop but the code uses loop=17.
