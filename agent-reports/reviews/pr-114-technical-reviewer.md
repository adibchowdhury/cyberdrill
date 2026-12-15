[technical-reviewer] verdict: PASS
commit: 1f900ddfc18cb81f9d9ccbc2344131e4c4b3ecec

- Previous finding fixed: the sample routing table now uses next hop 10.1.1.254 inside connected 10.1.1.0/24 for both the default route and the 'Gateway of last resort' line; '4 subnets, 3 masks' is correct (/24, /32, /16, /24). Lesson 1 now says route print prints the whole table.
- Rechecked: longest prefix before AD before metric, AD table, IOS codes, floating static syntax, connected and local routes. Fit and structure pass (5 lessons match JSON titles, no visuals). Checked from knowledge of Cisco documentation, not re-fetched.
