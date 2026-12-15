[security] verdict: PASS
commit: 67d4f9774de95043c7d96cc0de8329e567cf83cc

- sitemap.ts only lists public pages and navigable lessons. robots.ts disallows account pages (not a security control, just indexing). No auth, input or secret handling.
