export type GlyphName =
  | "laptop"
  | "switch"
  | "router"
  | "firewall"
  | "cloud"
  | "server"
  | "host"
  | "ap"
  | "phone"
  | "camera"
  | "controller"
  | "modem"
  | "balancer"
  | "printer"
  | "outlet"
  | "patchpanel";

export function Glyph({ name }: { name: GlyphName }) {
  return (
    <svg viewBox="0 0 48 32" className="h-8 w-12 shrink-0 text-accent" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
      <GlyphShape name={name} />
    </svg>
  );
}

/** The device drawing alone, in a 48 x 32 box, for use inside a larger SVG. */
export function GlyphShape({ name }: { name: GlyphName }) {
  return (
    <>
      {name === "outlet" ? (
        <>
          <rect x="14" y="3" width="20" height="26" rx="3" />
          <rect x="19" y="10" width="10" height="8" rx="1" />
          <path d="M22 18v2h4v-2" />
        </>
      ) : null}
      {name === "patchpanel" ? (
        <>
          <rect x="3" y="9" width="42" height="14" rx="2" />
          <path d="M8 13h4v5H8zM15 13h4v5h-4zM22 13h4v5h-4zM29 13h4v5h-4zM36 13h4v5h-4z" />
        </>
      ) : null}
      {name === "laptop" ? (
        <>
          <rect x="8" y="6" width="32" height="16" rx="2" />
          <path d="M14 26h20M24 22v4" />
        </>
      ) : null}
      {name === "switch" ? (
        <>
          <rect x="4" y="10" width="40" height="12" rx="2" />
          <circle cx="12" cy="16" r="1.4" fill="currentColor" stroke="none" />
          <circle cx="20" cy="16" r="1.4" fill="currentColor" stroke="none" />
          <circle cx="28" cy="16" r="1.4" fill="currentColor" stroke="none" />
          <circle cx="36" cy="16" r="1.4" fill="currentColor" stroke="none" />
        </>
      ) : null}
      {name === "router" ? (
        <>
          <rect x="6" y="8" width="36" height="16" rx="3" />
          <path d="M16 16h8M20 13l4 3-4 3M32 16h-6M30 13l-4 3 4 3" />
        </>
      ) : null}
      {name === "firewall" ? (
        <>
          <rect x="10" y="4" width="28" height="24" rx="2" />
          <path d="M10 12h28M10 20h28M19 4v24M29 4v24" />
        </>
      ) : null}
      {name === "cloud" ? (
        <path d="M16 22h18a7 7 0 0 0 1-14 9 9 0 0 0-17-2A6 6 0 0 0 16 22z" />
      ) : null}
      {name === "server" ? (
        <>
          <rect x="10" y="3" width="28" height="7" rx="1.5" />
          <rect x="10" y="12.5" width="28" height="7" rx="1.5" />
          <rect x="10" y="22" width="28" height="7" rx="1.5" />
        </>
      ) : null}
      {name === "host" ? (
        <>
          <rect x="12" y="5" width="24" height="16" rx="2" />
          <path d="M18 26h12" />
        </>
      ) : null}
      {name === "ap" ? (
        <>
          <path d="M24 22v-6" />
          <circle cx="24" cy="14" r="2" fill="currentColor" stroke="none" />
          <path d="M16 12a10 10 0 0 1 16 0M12 8a16 16 0 0 1 24 0" />
        </>
      ) : null}
      {name === "phone" ? <rect x="18" y="4" width="12" height="24" rx="2" /> : null}
      {name === "camera" ? (
        <>
          <rect x="6" y="8" width="36" height="16" rx="2" />
          <circle cx="24" cy="16" r="4" />
        </>
      ) : null}
      {name === "controller" ? (
        <>
          <rect x="8" y="8" width="32" height="16" rx="2" />
          <circle cx="16" cy="16" r="1.5" fill="currentColor" stroke="none" />
          <circle cx="24" cy="16" r="1.5" fill="currentColor" stroke="none" />
          <circle cx="32" cy="16" r="1.5" fill="currentColor" stroke="none" />
        </>
      ) : null}
      {name === "modem" ? (
        <>
          <rect x="8" y="12" width="32" height="12" rx="2" />
          <path d="M24 12V6M20 8l4-3 4 3" />
        </>
      ) : null}
      {name === "printer" ? (
        <>
          <path d="M16 11V4h16v7" />
          <rect x="8" y="11" width="32" height="12" rx="2" />
          <path d="M16 19h16v9H16z" />
          <circle cx="35" cy="15" r="1.2" fill="currentColor" stroke="none" />
        </>
      ) : null}
      {name === "balancer" ? (
        <>
          <path d="M24 4v6M14 14h20M14 14v4M34 14v4" />
          <rect x="8" y="18" width="10" height="8" rx="1.5" />
          <rect x="19" y="18" width="10" height="8" rx="1.5" />
          <rect x="30" y="18" width="10" height="8" rx="1.5" />
        </>
      ) : null}
    </>
  );
}
