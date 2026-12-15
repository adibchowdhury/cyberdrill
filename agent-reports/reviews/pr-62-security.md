[security] verdict: PASS
commit: 40d3e3d4fbcfdc75669c7f5779c446a9f063153a

Metadata only (canonical URLs, descriptions) in app/layout.tsx and path pages. Canonical paths are built from route params only after the curriculum lookup succeeds, so untrusted input is not reflected. metadataBase uses NEXT_PUBLIC_SITE_URL (public by design). No new dependencies. Reminder: set NEXT_PUBLIC_SITE_URL in production or canonicals point at localhost.
