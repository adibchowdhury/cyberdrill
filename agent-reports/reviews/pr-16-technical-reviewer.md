[technical-reviewer] verdict: PASS
commit: bef0028a832ae943882e261e5b82ae5b85208ec1

Network module 7 diagrams. Ids match 07-ipv6-addressing.md. I ran the shared parser and shortener on test cases: leading zeros dropped, longest zero run becomes ::, first on tie, single zero group not shortened, `::`, `::1`, `1::` OK, double :: and a :: standing for no group rejected (RFC 5952). Address types correct: 2000::/3, fe80::/10, fc00::/7 (fd00::/8 in practice), ff00::/8, 2001:db8::/32 documentation, ::1/128, ::/128. SLAAC text correct: RS type 133 to ff02::2, RA type 134, M/O/A flags, DHCPv6 on UDP 547 to ff02::1:2, gateway is the router link-local address. Minor: a code comment says no zone index but the classifier strips a %zone suffix; harmless.
