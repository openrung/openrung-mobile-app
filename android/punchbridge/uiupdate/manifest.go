// SPDX-License-Identifier: GPL-3.0-or-later

// Package uiupdate stages signed presentation updates for the three app hosts.
package uiupdate

import (
	"crypto/ed25519"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"strings"
)

// The scheduled manifest publisher may advertise a release, but cannot sign code.
// releaseKeys authorizes UI archives independently of the manifest signing keys.
// Each list may hold more than one key, so a key can be rotated: ship builds
// that pin both the old and the new key before signing with the new one.
// manifestKeys mirrors AppConfig.MANIFEST_SIGNING_KEYS (src/config.ts).
var manifestKeys = []string{
	"3443068d4cb27dd474dee11155c365a44df6a24c560b8ae2cb019487b555bfc7",
}
var releaseKeys = []string{
	"3ef109268d90eb7902421782413cae27b8323641458164bc55e2c532ebbdeaa0",
}

type envelope struct {
	Schema  int
	Payload []byte `json:"payload_b64"`
	Sig     string
}

// verify accepts a signature made by any of the pinned keys.
func (e envelope) verify(pins []string, dst any) error {
	parts := strings.Split(e.Sig, ";")
	if e.Schema != 1 || len(parts) != 3 || parts[0] != "ed25519" {
		return errors.New("invalid UI envelope")
	}
	signature, err := base64.StdEncoding.DecodeString(parts[2])
	if err != nil {
		return errors.New("invalid UI signature")
	}
	for _, pin := range pins {
		key, err := hex.DecodeString(pin)
		if err == nil && len(key) == ed25519.PublicKeySize && ed25519.Verify(key, e.Payload, signature) {
			return json.Unmarshal(e.Payload, dst)
		}
	}
	return errors.New("invalid UI signature")
}

type artifact struct {
	Runtime string
	SHA256  string
}

type release struct {
	Schema                int
	Revision              int64
	Android, IOS, Desktop artifact
}

func (u *Updater) offer(raw string) (int64, string, error) {
	var outer envelope
	var manifest struct {
		Schema int
		UI     *envelope
	}
	if err := json.Unmarshal([]byte(raw), &outer); err != nil {
		return 0, "", err
	}
	if err := outer.verify(u.manifestPins, &manifest); err != nil {
		return 0, "", err
	}
	if manifest.Schema != 1 || manifest.UI == nil {
		return 0, "", nil
	}
	var r release
	if err := manifest.UI.verify(u.releasePins, &r); err != nil {
		return 0, "", err
	}
	if r.Schema != 1 || r.Revision <= 0 {
		return 0, "", errors.New("invalid UI release")
	}
	target := map[string]artifact{"android": r.Android, "ios": r.IOS, "desktop": r.Desktop}[u.platform]
	if target.Runtime != u.build || u.build == "" {
		return 0, "", nil
	}
	if hash, err := hex.DecodeString(target.SHA256); err != nil || len(hash) != 32 {
		return 0, "", errors.New("invalid UI digest")
	}
	return r.Revision, target.SHA256, nil
}
