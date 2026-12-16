[technical-reviewer] verdict: PASS
commit: 3bff689284d1c9a55e64259a6631816753a515ba

- components/visuals/certificate-chain.tsx: correct. Server sends its certificate plus the intermediate, signed by the intermediate, which is signed by a root already in the browser's trust store (root is correctly drawn inside 'Your computer', so no network call to the root). Name match and validity dates are real checks. Private 10.x address and example.com only. Registered and embedded in Cybersecurity module 5 lesson 5 (signatures and certificates).
