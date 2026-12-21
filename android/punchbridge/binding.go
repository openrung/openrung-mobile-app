// Package libbox exposes OpenRung's native transport adapters through the same
// gomobile package as sing-box. Keeping the APIs in one generated AAR is
// important: separate gomobile AARs would each ship go.Seq and a separate Go
// runtime, which Android cannot safely link into one application.
package libbox

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"crypto/tls"
	"crypto/x509"
	"encoding/hex"
	"errors"
	"fmt"
	"net/http"
	"runtime"
	"strings"
	"time"

	"github.com/openrung/openrung/punchcore"
	"github.com/sagernet/sing-box/experimental/libbox/internal/openrungpunch"
)

type openRungPunchDialer func(
	context.Context,
	*openrungpunch.Dialer,
) (*openrungpunch.Establishment, punchcore.PunchResult, error)

func dialOpenRungPunch(
	ctx context.Context,
	dialer *openrungpunch.Dialer,
) (*openrungpunch.Establishment, punchcore.PunchResult, error) {
	return dialer.Establish(ctx)
}

// iosConstructorRequiresSocketProtector reports whether the iOS constructor must
// refuse this runtime. iOS has no VpnService socket protection API, so an actual
// iOS build uses the nil-protector path. The constructor's symbol is also present
// in Android's AAR; calls from any non-iOS runtime fail closed.
func iosConstructorRequiresSocketProtector() bool {
	return iosConstructorRequiresSocketProtectorForGOOS(runtime.GOOS)
}

func iosConstructorRequiresSocketProtectorForGOOS(goos string) bool {
	return goos != "ios"
}

func openRungPunchHTTPClient(insecure bool, fingerprint string) (*http.Client, error) {
	pin, err := decodeCertFingerprint(fingerprint)
	if err != nil {
		return nil, err
	}
	if insecure && len(pin) == 0 {
		return nil, errors.New("self-signed punch coordinator requires a SHA-256 certificate pin")
	}
	// Certificate pinning changes only TLS verification. Keep punchcore's
	// public-address dialer and redirect policy for every coordinator.
	client := punchcore.HardenedHTTPClient()
	if len(pin) != 0 {
		tlsConfig := &tls.Config{MinVersion: tls.VersionTLS12}
		// Exact leaf pinning replaces public-CA verification for the deployed self-signed
		// bare-IP coordinator. The callback also enforces the certificate validity window.
		tlsConfig.InsecureSkipVerify = true //nolint:gosec // authenticated below by exact SHA-256 pin
		tlsConfig.VerifyPeerCertificate = func(rawCerts [][]byte, _ [][]*x509.Certificate) error {
			if len(rawCerts) == 0 {
				return errors.New("punch coordinator presented no certificate")
			}
			actual := sha256.Sum256(rawCerts[0])
			if subtle.ConstantTimeCompare(actual[:], pin) != 1 {
				return errors.New("punch coordinator certificate pin mismatch")
			}
			certificate, err := x509.ParseCertificate(rawCerts[0])
			if err != nil {
				return fmt.Errorf("parse punch coordinator certificate: %w", err)
			}
			now := time.Now()
			if now.Before(certificate.NotBefore) || now.After(certificate.NotAfter) {
				return errors.New("punch coordinator certificate is outside its validity window")
			}
			return nil
		}
		client.Transport.(*http.Transport).TLSClientConfig = tlsConfig
	}
	return client, nil
}

func decodeCertFingerprint(value string) ([]byte, error) {
	normalized := strings.NewReplacer(":", "", " ", "").Replace(strings.TrimSpace(value))
	if normalized == "" {
		return nil, nil
	}
	decoded, err := hex.DecodeString(normalized)
	if err != nil || len(decoded) != sha256.Size {
		return nil, errors.New("invalid punch coordinator SHA-256 certificate pin")
	}
	return decoded, nil
}
