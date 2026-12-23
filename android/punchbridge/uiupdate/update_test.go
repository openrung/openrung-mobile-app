// SPDX-License-Identifier: GPL-3.0-or-later

package uiupdate

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"slices"
	"testing"
	"testing/synctest"
)

func pack(t *testing.T, entry string) []byte {
	t.Helper()
	var b bytes.Buffer
	z := zip.NewWriter(&b)
	for _, path := range []string{entry, "assets/icon.png"} {
		f, err := z.Create(path)
		if err != nil {
			t.Fatal(err)
		}
		if _, err = f.Write([]byte(path)); err != nil {
			t.Fatal(err)
		}
	}
	if err := z.Close(); err != nil {
		t.Fatal(err)
	}
	return b.Bytes()
}

func sign(t *testing.T, key ed25519.PrivateKey, payload any) json.RawMessage {
	t.Helper()
	body, err := json.Marshal(payload)
	if err != nil {
		t.Fatal(err)
	}
	signature := base64.StdEncoding.EncodeToString(ed25519.Sign(key, body))
	b, err := json.Marshal(map[string]any{"schema": 1, "payload_b64": body, "sig": "ed25519;test;" + signature})
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func TestLifecycle(t *testing.T) {
	for _, platform := range []string{"android", "ios", "desktop"} {
		t.Run(platform, func(t *testing.T) {
			base := t.TempDir()
			pub, key, _ := ed25519.GenerateKey(nil)
			codePub, codeKey, _ := ed25519.GenerateKey(nil)
			retiredPub, _, _ := ed25519.GenerateKey(nil)
			calls := 0
			b := pack(t, New(base, platform, "1").entry)
			fetchBytes := b
			host := func() *Updater {
				u := New(base, platform, "1")
				// A retired key ahead of the current one, as during a rotation.
				u.manifestPins = []string{hex.EncodeToString(retiredPub), hex.EncodeToString(pub)}
				u.releasePins = []string{hex.EncodeToString(retiredPub), hex.EncodeToString(codePub)}
				u.fetch = func(_ context.Context, p string, r int64) ([]byte, error) {
					calls++
					if p != platform {
						t.Fatal(p)
					}
					return fetchBytes, nil
				}
				return u
			}
			offer := func(rev int, build string, signer ed25519.PrivateKey) string {
				inner := sign(t, signer, map[string]any{"schema": 1, "revision": rev, platform: map[string]string{"runtime": build, "sha256": fmt.Sprintf("%x", sha256.Sum256(b))}})
				return string(sign(t, key, map[string]any{"schema": 1, "ui": inner}))
			}
			u := host()
			if assets, _ := u.Launch(); assets != nil {
				t.Fatal("expected embedded UI")
			}
			if u.stage(t.Context(), offer(1, "1", key)) == nil || u.stage(t.Context(), "{}") == nil {
				t.Fatal("accepted invalid signature")
			}
			if err := u.stage(t.Context(), offer(1, "2", codeKey)); err != nil || calls != 0 {
				t.Fatal("downloaded incompatible release")
			}
			first := offer(1, "1", codeKey)
			fetchBytes = []byte("tampered")
			if u.stage(t.Context(), first) == nil || u.state.Highest != 0 {
				t.Fatal("accepted corrupt download")
			}
			fetchBytes = b
			if err := u.stage(t.Context(), first); err != nil {
				t.Fatal(err)
			}
			u.MarkHealthy() // embedded session must not confirm pending
			u = host()
			assets, path := u.Launch()
			if assets == nil || u.trial != first {
				t.Fatal("missing trial")
			}
			if platform != "desktop" {
				data, err := os.ReadFile(filepath.Join(filepath.Dir(path), "assets/icon.png"))
				if err != nil || string(data) != "assets/icon.png" {
					t.Fatal("missing native asset", err)
				}
			} else if _, err := fs.ReadFile(assets, "index.html"); err != nil {
				t.Fatal(err)
			}
			u.MarkHealthy()
			second := offer(2, "1", codeKey)
			if err := u.stage(t.Context(), second); err != nil {
				t.Fatal(err)
			}
			u = host()
			if assets, _ := u.Launch(); assets == nil || u.trial != second {
				t.Fatal("missing second trial")
			}
			// Simulate process death before React mounts.
			u = host()
			if assets, _ := u.Launch(); assets == nil || u.trial != "" || u.state.Stable != first {
				t.Fatal("failed rollback")
			}
			if err := u.stage(t.Context(), second); err != nil || calls != 3 {
				t.Fatal("retried bad revision")
			}
			if err := u.write(name(1), []byte("tampered")); err != nil {
				t.Fatal(err)
			}
			if assets, _ := host().Launch(); assets != nil {
				t.Fatal("trusted corrupted cache")
			}
		})
	}
}

func TestOffersDuringDownload(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		u := New(t.TempDir(), "ios", "1")
		pub, key, _ := ed25519.GenerateKey(nil)
		codePub, codeKey, _ := ed25519.GenerateKey(nil)
		u.manifestPins = []string{hex.EncodeToString(pub)}
		u.releasePins = []string{hex.EncodeToString(codePub)}
		b := pack(t, u.entry)
		offer := func(revision int64) {
			inner := sign(t, codeKey, release{Schema: 1, Revision: revision, IOS: artifact{
				Runtime: "1", SHA256: fmt.Sprintf("%x", sha256.Sum256(b)),
			}})
			u.Offer(string(sign(t, key, map[string]any{"schema": 1, "ui": inner})))
		}
		var downloads []int64
		resume := make(chan struct{})
		u.fetch = func(ctx context.Context, _ string, revision int64) ([]byte, error) {
			downloads = append(downloads, revision)
			switch revision {
			case 1:
				<-resume
			case 3:
				<-ctx.Done()
				return nil, ctx.Err()
			}
			return b, nil
		}

		offer(1) // hydrated offline
		synctest.Wait()
		if len(downloads) != 0 {
			t.Fatal("downloaded while disconnected")
		}
		u.SetConnected(true)
		synctest.Wait()
		offer(2) // fresh manifest arrives while the cached one is downloading
		synctest.Wait()
		if !slices.Equal(downloads, []int64{1}) {
			t.Fatalf("expected one active download, got %v", downloads)
		}
		close(resume)
		synctest.Wait()
		if u.state.Highest != 2 {
			t.Fatal("lost the fresh offer")
		}

		offer(3)
		synctest.Wait()
		offer(4)
		u.SetConnected(false)
		synctest.Wait()
		if u.running || u.state.Highest != 2 || !slices.Equal(downloads, []int64{1, 2, 3}) {
			t.Fatalf("disconnect failed to stop downloads: %v", downloads)
		}
		u.SetConnected(true)
		synctest.Wait()
		if u.state.Highest != 4 || !slices.Equal(downloads, []int64{1, 2, 3, 4}) {
			t.Fatalf("did not resume latest offer: %v", downloads)
		}
	})
}

func TestRejectInvalidArchives(t *testing.T) {
	for _, entry := range []string{"../outside", "/absolute", "a\\b", "no-entry"} {
		b := pack(t, entry)
		if _, err := archive(b, fmt.Sprintf("%x", sha256.Sum256(b)), "bundle.hbc"); err == nil {
			t.Fatal(entry)
		}
	}
}

func TestLaunchPrunesOtherBuilds(t *testing.T) {
	base := t.TempDir()
	old := filepath.Join(base, "ui", "android", "0")
	if err := os.MkdirAll(old, 0700); err != nil {
		t.Fatal(err)
	}
	u := New(base, "android", "1")
	u.releasePins = []string{"00"}
	if err := u.write("state.json", []byte("{}")); err != nil {
		t.Fatal(err)
	}
	u.Launch()
	if _, err := os.Stat(old); !os.IsNotExist(err) {
		t.Fatal("kept another build's staged UI")
	}
	if _, err := os.Stat(filepath.Join(u.dir, "state.json")); err != nil {
		t.Fatal("removed this build's state", err)
	}
}

func TestDownloadUsesProxy(t *testing.T) {
	var target string
	proxy := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		target = r.Method + " " + r.Host
		w.WriteHeader(http.StatusBadGateway)
	}))
	defer proxy.Close()
	address, err := url.Parse(proxy.URL)
	if err != nil {
		t.Fatal(err)
	}
	u := New(t.TempDir(), "desktop", "1")
	u.Proxy = func(*http.Request) (*url.URL, error) { return address, nil }
	if _, err := u.fetch(t.Context(), "desktop", 1); err == nil {
		t.Fatal("expected the refused tunnel to fail the download")
	}
	if target != "CONNECT github.com:443" {
		t.Fatalf("download bypassed the proxy: %q", target)
	}
}
