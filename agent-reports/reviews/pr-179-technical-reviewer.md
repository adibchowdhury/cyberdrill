[technical-reviewer] verdict: PASS
commit: e513f97d4bf5e1475e33da576b32af1ce997c5ac

- Structure: file and 5 lesson titles match the JSON; all sections present; no visuals.
- Accuracy checked (RFC 7296, WireGuard docs, MITRE ATT&CK T1133, T1078, T1621): ESP protocol 50, UDP 500/4500, IKEv2, WireGuard crypto set and Linux 5.6, AllowedIPs behavior, Add-VpnConnection options, radtest syntax, nftables rules all correct.
- Optional: radtest only proves the password check; say MFA is tested with a real client.
