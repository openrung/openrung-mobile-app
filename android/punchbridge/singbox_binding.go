package libbox

import (
	"encoding/json"

	"github.com/openrung/openrung/connectcore/client"
)

// openRungSingBoxInput holds the sing-box build inputs SingBoxConfiguration.kt /
// SingBoxConfiguration.swift assemble and hand the engine through
// OpenRungMobileHost.SettingsJSON, with every emission decision left to
// connectcore's shared builder (client.BuildSingBoxConfig). The engine supplies
// the relay and the bridge endpoint itself; only the checked-in fixtures
// (testdata/singbox-binding) carry them here.
type openRungSingBoxInput struct {
	// Relay carries the connection identity fields of the selected relay
	// (public_host, public_port, protocol, flow, exit_mode, client_id,
	// reality_public_key, short_id, server_name) under the broker's canonical
	// wire names, so it decodes straight into brokerapi.RelayDescriptor.
	Relay json.RawMessage `json:"relay"`
	// TunnelIPv4Address / TunnelIPv6Address are the TUN addresses; empty keeps
	// connectcore's defaults, which equal the mobile constants.
	TunnelIPv4Address string `json:"tunnel_ipv4_address"`
	TunnelIPv6Address string `json:"tunnel_ipv6_address"`
	// MTU must be set: connectcore defaults a zero MTU to 1500, which would
	// silently replace mobile's deliberate 1400.
	MTU int `json:"mtu"`
	// BridgeHost and BridgePort redirect the VLESS outbound to a local punch or
	// WSS loopback adapter. Mobile bridges always own a platform-protected
	// outer socket (VpnService.protect / the provider's tunnel-exempt socket),
	// so an active bridge also suppresses every TUN route exclusion — a peer
	// /32 on a protected transport would leak unrelated apps' traffic.
	BridgeHost string `json:"bridge_host"`
	BridgePort int    `json:"bridge_port"`
	// LogLevel is "info" for debug builds and "warn" for release.
	LogLevel string `json:"log_level"`
	// RouteFindProcess emits route.find_process (Android; iOS leaves it off).
	RouteFindProcess bool `json:"route_find_process"`
	// ProbeDomainSuffixes are the platform's ProbeTargets, so the
	// probe-priority DNS and route pins match the endpoints the platform
	// actually probes.
	ProbeDomainSuffixes []string `json:"probe_domain_suffixes"`
	// SplitTunnel enables split tunneling when non-nil; connectcore validates
	// its countries and rule-set directory and emits a byte-identical no-split
	// config for all-empty rules.
	SplitTunnel *openRungSplitTunnelInput `json:"split_tunnel"`
}

type openRungSplitTunnelInput struct {
	BypassLAN        bool     `json:"bypass_lan"`
	BypassCountries  []string `json:"bypass_countries"`
	ExcludedPackages []string `json:"excluded_packages"`
	RuleSetDirectory string   `json:"rule_set_directory"`
}

func (input *openRungSplitTunnelInput) rules() *client.SplitTunnelRules {
	if input == nil {
		return nil
	}
	return &client.SplitTunnelRules{
		BypassLAN:        input.BypassLAN,
		BypassCountries:  input.BypassCountries,
		ExcludedPackages: input.ExcludedPackages,
		RuleSetDirectory: input.RuleSetDirectory,
	}
}
