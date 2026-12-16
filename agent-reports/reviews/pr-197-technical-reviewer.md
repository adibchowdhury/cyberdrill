[technical-reviewer] verdict: PASS
commit: 1829e2d911a38bc2a21f58877e24dd4545eb71d7

- File 30-linux-firewalls.md; all 5 lessons present in order with exact titles; all sections present; no visuals.
- Checked against ufw, firewalld and nftables docs: ufw limit (6 connections in 30 s), port without /tcp opens both protocols, ufw inactive by default on Ubuntu, Docker bypass; firewalld zones, runtime vs permanent, --runtime-to-permanent, --timeout, rich rule syntax; nftables table/chain/hook, nft -c -f, /etc/nftables.conf and /etc/sysconfig/nftables.conf, ICMPv6 caveat is stated. All correct.
