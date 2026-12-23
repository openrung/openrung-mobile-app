# sing-box binding fixtures

One `<scenario>.input.json` per platform scenario — the shared sing-box builder's settings
for that scenario, in this repo's own JSON shape — and one frozen
`<scenario>.golden.json` holding the builder's output for it.

The three suites compose into the platform emission expectations running end-to-end against
the shared Go builder (`connectcore/client`, pinned in `android/punchbridge/go.mod`), without
the JVM or the pod-free XCTest bundle loading the gomobile engine:

- `android/punchbridge/singbox_binding_test.go` is the only writer of the goldens and pins
  input → config by calling the builder directly. Regenerate deliberately with
  `UPDATE_SINGBOX_BINDING_GOLDEN=1 go test -run TestSingBoxConfigGolden .`
  from `android/punchbridge`.
- `SingBoxConfigurationBindingInputTest(.kt)` / `SingBoxConfigurationBindingInputTests` (Swift)
  pin the engine settings each platform hands connectcore against the inputs, minus the
  `relay` and bridge fields connectcore supplies itself.
- `SingBoxConfigurationDnsTest` / `SingBoxConfigurationSplitTunnelTest` /
  `StartupProbeChinaBypassTest` (Kotlin) and `DnsConfigurationTests` /
  `SplitTunnelConfigurationTests` (Swift) hold the goldens to the platform's own constants
  (default resolvers, probe domains), plus the LAN-only shape, which `connectcore/client` does
  not assert. Every other expectation about the emitted config belongs to the
  `connectcore/client` tests: add new ones there, not here.

The `relay` object in every input carries the broker's canonical wire names and one shared
test identity; scenario axes are the platform (`route_find_process` and `excluded_packages`
are Android-only), an optional loopback bridge, and the split-tunnel variants. All inputs use
the release log level ("warn"); the debug→"info" mapping is pinned separately by the
settings suites.
