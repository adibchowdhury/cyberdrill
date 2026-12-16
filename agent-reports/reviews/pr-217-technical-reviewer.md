[technical-reviewer] verdict: PASS
commit: 8fce81f00bed0da68ecdcc483fe13f2fa6a06a7e

- Earlier finding fixed: the laptop now reaches the public address 203.0.113.25 (documentation range) on the firewall, which passes port 22 to the VM's private 10.0.1.4; port 3389 is dropped (no rule, default deny). Description matches the picture and the lesson. Ports 22 SSH and 3389 RDP correct.
- Check files untouched.
