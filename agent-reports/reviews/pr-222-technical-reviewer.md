[technical-reviewer] verdict: PASS
commit: 85f4e45f2903da3e6a53dbc08fb1417a89792df7

- components/visuals/dns-log-beacon.tsx: correct. Resolver log shows one normal lookup and a repeating lookup of a random-looking name at 3 s intervals; timing in the flows (3.5, 6.5, 9.5) matches the 'Every 3 seconds' tag. Beacon intervals in real malware are usually longer and jittered, but the lesson text only calls it a regular rhythm, which is accurate. example.com/example.net and private addresses only. Registered and embedded in Cybersecurity module 4 lesson 3 (DNS).
