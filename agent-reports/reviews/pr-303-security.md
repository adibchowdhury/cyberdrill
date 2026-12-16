[security] verdict: PASS
commit: e4ffa800740dfdf7363b116a25ce7c1368a8a8b1

`app/terms/page.tsx` is static JSX text with internal `next/link` links only (`/privacy`, `/contact`, `/pricing`). No raw HTML, scripts, external links, secrets or data handling. Backlog tick only otherwise.
