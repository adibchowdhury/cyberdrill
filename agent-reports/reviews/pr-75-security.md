[security] verdict: PASS
commit: 3597e87af77298690372b426201175487098face

- JSON-LD component uses dangerouslySetInnerHTML on JSON.stringify output with '<' escaped to \u003c, so values cannot close the script tag. Inputs are static curriculum titles and the site URL. No new dependencies, no personal data.
