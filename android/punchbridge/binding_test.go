package libbox

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"runtime"
	"strings"
	"testing"

	"github.com/openrung/openrung/punchcore"
	"github.com/sagernet/sing-box/experimental/libbox/internal/openrungpunch"
)

// loopbackPunchHTTPClient reaches an httptest coordinator, which punchcore's
// hardened client refuses because the address is not public.
func loopbackPunchHTTPClient(insecure bool, fingerprint string) (*http.Client, error) {
	client, err := openRungPunchHTTPClient(insecure, fingerprint)
	if err != nil {
		return nil, err
	}
	// Keep the production TLS and redirect checks for the test server.
	client.Transport.(*http.Transport).DialContext = nil
	return client, nil
}

// Android must never dial a punch socket the VPN could recapture; iOS has no
// protector and uses the session package's explicit nil-protector path.
func TestPunchEstablisherSocketProtectionPolicy(t *testing.T) {
	const (
		coordinatorURL = "https://coordinator.example"
		relayID        = "relay-test"
	)
	for name, test := range map[string]struct {
		allowUnprotected bool
		reason           string
	}{
		"android without a protector fails closed": {false, "protect"},
		"ios selects the nil-protector path":       {true, "discovery"},
	} {
		t.Run(name, func(t *testing.T) {
			dialed := false
			establish := openRungEnginePunchEstablisher(nil, test.allowUnprotected, func(
				_ context.Context,
				dialer *openrungpunch.Dialer,
			) (*openrungpunch.Establishment, punchcore.PunchResult, error) {
				dialed = true
				if dialer.Hub.BaseURL != coordinatorURL || dialer.RelayID != relayID {
					t.Errorf("dialer changed coordinator/relay: %+v", dialer)
				}
				if dialer.ProtectSocket != nil || !dialer.AllowUnprotectedSocket {
					t.Error("nil-protector path not selected explicitly")
				}
				return nil, punchcore.PunchResult{Reason: "discovery"}, errors.New("test stop")
			})
			path, result, err := establish(context.Background(), punchcore.HubClient{BaseURL: coordinatorURL}, relayID)
			if path != nil || err == nil || result.Reason != test.reason || dialed != test.allowUnprotected {
				t.Fatalf("path=%v reason=%q dialed=%v err=%v", path, result.Reason, dialed, err)
			}
		})
	}
}

func TestIOSConstructorAllowsUnprotectedSocketsOnlyOnIOS(t *testing.T) {
	for _, test := range []struct {
		goos             string
		requireProtector bool
	}{
		{goos: "ios", requireProtector: false},
		{goos: "android", requireProtector: true},
		{goos: "darwin", requireProtector: true},
		{goos: "linux", requireProtector: true},
	} {
		if got := iosConstructorRequiresSocketProtectorForGOOS(test.goos); got != test.requireProtector {
			t.Errorf(
				"GOOS %q requires protector = %v, want %v",
				test.goos,
				got,
				test.requireProtector,
			)
		}
	}

	if got, want := iosConstructorRequiresSocketProtector(), runtime.GOOS != "ios"; got != want {
		t.Fatalf("requires protector on %s = %v, want %v", runtime.GOOS, got, want)
	}
}

func TestPinnedPunchHTTPClientRejectsLoopback(t *testing.T) {
	server := httptest.NewTLSServer(http.NotFoundHandler())
	defer server.Close()
	fingerprint := sha256.Sum256(server.Certificate().Raw)
	for _, insecure := range []bool{false, true} {
		client, err := openRungPunchHTTPClient(insecure, hex.EncodeToString(fingerprint[:]))
		if err != nil {
			t.Fatal(err)
		}
		response, err := client.Get(server.URL)
		if err == nil {
			response.Body.Close()
			t.Errorf("insecure=%t: pinned client reached loopback", insecure)
		} else if !strings.Contains(err.Error(), "requires a public address") {
			t.Errorf("insecure=%t: unexpected dial error: %v", insecure, err)
		}
	}
}

func TestPinnedPunchHTTPClient(t *testing.T) {
	server := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = io.WriteString(w, "ok")
	}))
	defer server.Close()

	fingerprint := sha256.Sum256(server.Certificate().Raw)
	client, err := loopbackPunchHTTPClient(true, hex.EncodeToString(fingerprint[:]))
	if err != nil {
		t.Fatal(err)
	}
	response, err := client.Get(server.URL)
	if err != nil {
		t.Fatalf("pinned request failed: %v", err)
	}
	_ = response.Body.Close()

	badPin := make([]byte, sha256.Size)
	badClient, err := loopbackPunchHTTPClient(true, hex.EncodeToString(badPin))
	if err != nil {
		t.Fatal(err)
	}
	if response, err = badClient.Get(server.URL); err == nil {
		_ = response.Body.Close()
		t.Fatal("request with the wrong coordinator pin unexpectedly succeeded")
	}
}

func TestSelfSignedPunchHTTPClientRequiresPin(t *testing.T) {
	if _, err := openRungPunchHTTPClient(true, ""); err == nil {
		t.Fatal("self-signed transport without a certificate pin unexpectedly succeeded")
	}
}
