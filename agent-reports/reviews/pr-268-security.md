[security] verdict: PASS
commit: c0f2446c26b28b315a1804372404c2967fb9fd92

- Simulator code and tests only (lib/sim): no network, DOM, storage or env use. The shared secret and password are simulated values reusing the existing sim constant.
