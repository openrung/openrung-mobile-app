package libbox

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/openrung/openrung/brokerapi"
	"github.com/openrung/openrung/connectcore/client"
)

// The sing-box fixtures: one .input.json per platform scenario (the settings
// the Kotlin/Swift assembly must produce, pinned by the platform suites, plus
// the relay and bridge connectcore supplies), and one frozen .golden.json
// holding the built config. This test is the only writer of the goldens;
// regenerate deliberately with:
//
//	UPDATE_SINGBOX_BINDING_GOLDEN=1 go test -run TestSingBoxConfigGolden .
const singBoxBindingFixtureDir = "../../testdata/singbox-binding"

func singBoxScenarioNames(t *testing.T) []string {
	t.Helper()
	entries, err := os.ReadDir(singBoxBindingFixtureDir)
	if err != nil {
		t.Fatalf("reading fixture directory: %v", err)
	}
	var names []string
	for _, entry := range entries {
		if name, ok := strings.CutSuffix(entry.Name(), ".input.json"); ok {
			names = append(names, name)
		}
	}
	if len(names) < 10 {
		t.Fatalf("only %d scenarios found; the fixture directory changed shape", len(names))
	}
	return names
}

func readSingBoxFixture(t *testing.T, name string) string {
	t.Helper()
	raw, err := os.ReadFile(filepath.Join(singBoxBindingFixtureDir, name))
	if err != nil {
		t.Fatalf("reading %s: %v", name, err)
	}
	return string(raw)
}

// buildSingBoxFixture builds one fixture input through connectcore's shared
// builder, with the fixed mobile shape the engine uses (connectcore's
// Engine.mobileConfig): full-device TUN, DoH failover DNS, clash_api traffic
// accounting, and bridges that own a platform-protected outer socket.
func buildSingBoxFixture(t *testing.T, name string) []byte {
	t.Helper()
	var input openRungSingBoxInput
	if err := decodeOpenRungObject(readSingBoxFixture(t, name+".input.json"), &input); err != nil {
		t.Fatalf("decode input: %v", err)
	}
	var relay brokerapi.RelayDescriptor
	if err := json.Unmarshal(input.Relay, &relay); err != nil {
		t.Fatalf("decode relay: %v", err)
	}
	config, err := client.BuildSingBoxConfig(client.SingBoxConfigInput{
		Relay:                 relay,
		TunnelIPv4Address:     input.TunnelIPv4Address,
		TunnelIPv6Address:     input.TunnelIPv6Address,
		MTU:                   input.MTU,
		BridgeHost:            input.BridgeHost,
		BridgePort:            input.BridgePort,
		LogLevel:              input.LogLevel,
		RouteFindProcess:      input.RouteFindProcess,
		ProbeDomainSuffixes:   input.ProbeDomainSuffixes,
		SplitTunnel:           input.SplitTunnel.rules(),
		DNSShape:              client.DNSShapeDoHFailover,
		ClashAPI:              true,
		BridgeOwnsOuterSocket: true,
	})
	if err != nil {
		t.Fatalf("build failed: %v", err)
	}
	return config
}

// TestSingBoxConfigGolden composes with the Kotlin and Swift suites: they pin
// platform state → fixture input, this pins fixture input → built config, and
// the platform structural suites run their emission assertions against the
// frozen goldens — so the platform expectations hold against the shared
// builder without the JVM or a pod-free XCTest bundle loading the engine.
func TestSingBoxConfigGolden(t *testing.T) {
	for _, name := range singBoxScenarioNames(t) {
		t.Run(name, func(t *testing.T) {
			got := buildSingBoxFixture(t, name)
			goldenPath := filepath.Join(singBoxBindingFixtureDir, name+".golden.json")
			if os.Getenv("UPDATE_SINGBOX_BINDING_GOLDEN") != "" {
				if err := os.WriteFile(goldenPath, got, 0o644); err != nil {
					t.Fatalf("update golden: %v", err)
				}
			}
			want, err := os.ReadFile(goldenPath)
			if err != nil {
				t.Fatalf("read golden (run with UPDATE_SINGBOX_BINDING_GOLDEN=1 to create): %v", err)
			}
			if !bytes.Equal(got, want) {
				t.Fatalf("config drifted from %s:\n--- want\n%s\n--- got\n%s", goldenPath, want, got)
			}
		})
	}
}

// TestSingBoxConfigEmptySplitRulesEmitTheNoSplitConfig pins the
// identity the platform suites rely on: all-empty split rules and no split
// rules at all emit byte-identical configs, on both platform shapes.
func TestSingBoxConfigEmptySplitRulesEmitTheNoSplitConfig(t *testing.T) {
	for _, platform := range []string{"android", "ios"} {
		baseline := readSingBoxFixture(t, platform+"-tun.golden.json")
		emptied := readSingBoxFixture(t, platform+"-split-empty.golden.json")
		if baseline != emptied {
			t.Fatalf("%s: all-empty split rules must emit the exact no-split configuration", platform)
		}
	}
}
