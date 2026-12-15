[technical-reviewer] verdict: PASS
commit: c199afa776e29d426477d8edd5a44c080f4f397c

Network module 8 diagrams. Checked: `tcp-vs-udp`, `sockets-connections`, `traceroute-ttl` are registered and match the `{{visual:...}}` ids in 08-essential-protocols-and-ports.md. Facts correct: three-way handshake, ACK = next expected byte, retransmit on timer or duplicate ACKs, FIN close, UDP has no ack or resend, QUIC adds reliability over UDP, five-tuple identifies a connection, ICMP Time Exceeded is type 11, tracert uses ICMP echo, Linux traceroute defaults to UDP with port unreachable at the end, 192.0.2.0/24 and 203.0.113.0/24 are documentation ranges. Minor, not blocking: real tracert prints `*  *  *  Request timed out.` and three times per hop; the simplified output is flagged as illustrative.
