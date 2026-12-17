package libbox

import (
	"archive/tar"
	"bytes"
	"compress/gzip"
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/openrung/openrung/brokerapi"
)

const (
	testOpenRungOtaBuild    = "1.1.0+23"
	testOpenRungOtaPlatform = "android"
)

type testOpenRungOtaSigner struct {
	private ed25519.PrivateKey
	public  ed25519.PublicKey
}

func newTestOpenRungOtaSigner(seedByte byte) testOpenRungOtaSigner {
	private := ed25519.NewKeyFromSeed(bytes.Repeat([]byte{seedByte}, ed25519.SeedSize))
	return testOpenRungOtaSigner{private: private, public: private.Public().(ed25519.PublicKey)}
}

func (s testOpenRungOtaSigner) envelope(payload string) string {
	signature := base64.StdEncoding.EncodeToString(ed25519.Sign(s.private, []byte(payload)))
	envelope, _ := json.Marshal(map[string]any{
		"schema":      1,
		"payload_b64": base64.StdEncoding.EncodeToString([]byte(payload)),
		"sig":         "ed25519;0000000000000000;" + signature,
	})
	return string(envelope)
}

func testOpenRungOtaDescriptorJSON(overrides map[string]any) string {
	fields := map[string]any{
		"schema":    1,
		"kind":      "ota-bundle",
		"platform":  testOpenRungOtaPlatform,
		"for_build": testOpenRungOtaBuild,
		"seq":       3,
		"sha256":    strings.Repeat("ab", 32),
		"size":      100,
	}
	for key, value := range overrides {
		if value == testOpenRungOtaAbsent {
			delete(fields, key)
			continue
		}
		fields[key] = value
	}
	payload, _ := json.Marshal(fields)
	return string(payload)
}

var testOpenRungOtaAbsent = struct{ absent bool }{true}

func testOpenRungOtaInstallPayload(archive []byte, overrides map[string]any) string {
	digest := sha256.Sum256(archive)
	fields := map[string]any{
		"sha256": hex.EncodeToString(digest[:]),
		"size":   len(archive),
	}
	for key, value := range overrides {
		fields[key] = value
	}
	return testOpenRungOtaDescriptorJSON(fields)
}

type testOpenRungOtaEntry struct {
	name     string
	body     string
	typeflag byte
	linkname string
}

func testOpenRungOtaArchive(t *testing.T, entries ...testOpenRungOtaEntry) []byte {
	t.Helper()
	var buffer bytes.Buffer
	compressed := gzip.NewWriter(&buffer)
	writer := tar.NewWriter(compressed)
	for _, entry := range entries {
		typeflag := entry.typeflag
		if typeflag == 0 {
			typeflag = tar.TypeReg
		}
		header := &tar.Header{
			Name:     entry.name,
			Typeflag: typeflag,
			Mode:     0o644,
			Linkname: entry.linkname,
		}
		if typeflag == tar.TypeReg {
			header.Size = int64(len(entry.body))
		}
		if err := writer.WriteHeader(header); err != nil {
			t.Fatalf("write header %q: %v", entry.name, err)
		}
		if typeflag == tar.TypeReg {
			if _, err := writer.Write([]byte(entry.body)); err != nil {
				t.Fatalf("write body %q: %v", entry.name, err)
			}
		}
	}
	if err := writer.Close(); err != nil {
		t.Fatal(err)
	}
	if err := compressed.Close(); err != nil {
		t.Fatal(err)
	}
	return buffer.Bytes()
}

func testOpenRungOtaGoodArchive(t *testing.T) []byte {
	return testOpenRungOtaArchive(t,
		testOpenRungOtaEntry{name: "./bundle.hbc", body: "bytecode"},
		testOpenRungOtaEntry{name: "./drawable-mdpi/", typeflag: tar.TypeDir},
		testOpenRungOtaEntry{name: "./drawable-mdpi/src_assets_image.png", body: "png"},
		testOpenRungOtaEntry{name: "assets/node_modules/@scope/pkg/heading@2x.png", body: "png2"},
	)
}

type testOpenRungOtaFront struct {
	server   *httptest.Server
	requests atomic.Int32
}

func newTestOpenRungOtaFront(t *testing.T, handler http.HandlerFunc) *testOpenRungOtaFront {
	t.Helper()
	front := &testOpenRungOtaFront{}
	front.server = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		front.requests.Add(1)
		handler(w, r)
	}))
	t.Cleanup(front.server.Close)
	return front
}

func testOpenRungOtaServe(archive []byte) http.HandlerFunc {
	return func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write(archive)
	}
}

func newTestOpenRungOtaOperation(
	signer testOpenRungOtaSigner,
	fronts ...*testOpenRungOtaFront,
) *openRungOtaOperation {
	operation := newOpenRungOtaOperation(testOpenRungOtaPlatform, brokerapi.Options{
		AppVersion:      "1.1.0",
		Platform:        brokerapi.PlatformAndroid,
		PlatformVersion: "35",
	})
	operation.client = &http.Client{Timeout: 5 * time.Second}
	operation.keys = []ed25519.PublicKey{signer.public}
	operation.frontBaseURLs = nil
	for _, front := range fronts {
		operation.frontBaseURLs = append(operation.frontBaseURLs, front.server.URL)
	}
	return operation
}

func testOpenRungOtaApply(
	operation *openRungOtaOperation,
	storeDir string,
	envelopes ...string,
) *OpenRungOtaResult {
	defer operation.Close()
	return operation.Apply(
		"["+strings.Join(envelopes, ",")+"]", testOpenRungOtaBuild, 0, false, storeDir,
	)
}

func testOpenRungOtaStoreEntries(t *testing.T, storeDir string) []string {
	t.Helper()
	entries, err := os.ReadDir(storeDir)
	if os.IsNotExist(err) {
		return nil
	}
	if err != nil {
		t.Fatal(err)
	}
	names := []string{}
	for _, entry := range entries {
		names = append(names, entry.Name())
	}
	return names
}

func TestOpenRungOtaShipsWithNoPinnedKeyOrOnlyValidOnes(t *testing.T) {
	if got := len(openRungOtaPinnedKeys(openRungOtaSigningKeys)); got != len(openRungOtaSigningKeys) {
		t.Fatalf("%d of %d pinned OTA keys decode", got, len(openRungOtaSigningKeys))
	}
	for _, key := range openRungOtaSigningKeys {
		if key != strings.ToLower(key) {
			t.Fatalf("pinned OTA key %q is not lowercase hex", key)
		}
	}
	vectors := loadTestOpenRungOtaVectors(t)
	for _, key := range openRungOtaSigningKeys {
		if key == vectors.TestKey.PublicKeyHex {
			t.Fatal("the committed test key must never be pinned")
		}
	}
}

func TestOpenRungOtaDefaultsArePinnedFrontsAndRefuseRedirects(t *testing.T) {
	for _, constructed := range []OpenRungOtaOperation{
		NewOpenRungOtaOperationForAndroid("1.1.0", "35"),
		NewOpenRungOtaOperationForIOS("1.1.0", "18.2"),
	} {
		operation := constructed.(*openRungOtaOperation)
		want := []string{"https://d2r7mdpyevvs1m.cloudfront.net", "https://broker.openrung.org"}
		if !reflect.DeepEqual(operation.frontBaseURLs, want) {
			t.Fatalf("front base URLs = %v, want %v", operation.frontBaseURLs, want)
		}
		if operation.client.CheckRedirect == nil {
			t.Fatal("bundle downloads must refuse redirects")
		}
		if operation.client.Timeout != openRungOtaDownloadTimeout {
			t.Fatalf("download timeout = %v", operation.client.Timeout)
		}
		operation.Close()
	}
	android := NewOpenRungOtaOperationForAndroid("1.1.0", "35").(*openRungOtaOperation)
	ios := NewOpenRungOtaOperationForIOS("1.1.0", "18.2").(*openRungOtaOperation)
	if android.platform != "android" || ios.platform != "ios" {
		t.Fatalf("platforms = %q, %q", android.platform, ios.platform)
	}
}

func TestOpenRungOtaWithoutAPinnedKeyNothingVerifies(t *testing.T) {
	signer := newTestOpenRungOtaSigner(0x11)
	front := newTestOpenRungOtaFront(t, testOpenRungOtaServe(nil))
	operation := newTestOpenRungOtaOperation(signer, front)
	operation.keys = nil
	result := testOpenRungOtaApply(operation, t.TempDir(),
		signer.envelope(testOpenRungOtaDescriptorJSON(nil)))
	if result.Succeeded() || result.ErrorKind() != "verification" {
		t.Fatalf("result = %v %q, want verification failure", result.Succeeded(), result.ErrorKind())
	}
	if front.requests.Load() != 0 {
		t.Fatal("an unverified offer reached the network")
	}
}

func TestOpenRungOtaInstallsAVerifiedBundle(t *testing.T) {
	signer := newTestOpenRungOtaSigner(0x11)
	archive := testOpenRungOtaGoodArchive(t)
	digest := sha256.Sum256(archive)
	archiveSHA256 := hex.EncodeToString(digest[:])
	var seen *http.Request
	front := newTestOpenRungOtaFront(t, func(w http.ResponseWriter, r *http.Request) {
		seen = r.Clone(r.Context())
		_, _ = w.Write(archive)
	})
	storeDir := filepath.Join(t.TempDir(), "ota")
	result := testOpenRungOtaApply(newTestOpenRungOtaOperation(signer, front), storeDir,
		signer.envelope(testOpenRungOtaInstallPayload(archive, nil)))

	if !result.Succeeded() || result.Action() != OpenRungOtaActionInstall {
		t.Fatalf("result = %v %q %q", result.Succeeded(), result.Action(), result.ErrorKind())
	}
	if result.Seq() != 3 || result.Canary() || result.ArchiveSHA256() != archiveSHA256 {
		t.Fatalf("seq=%d canary=%v sha=%q", result.Seq(), result.Canary(), result.ArchiveSHA256())
	}
	wantDirectory := filepath.Join(storeDir, "3-"+archiveSHA256[:16])
	if result.Directory() != wantDirectory ||
		result.BundlePath() != filepath.Join(wantDirectory, "bundle.hbc") {
		t.Fatalf("directory=%q bundle=%q", result.Directory(), result.BundlePath())
	}
	bundleDigest := sha256.Sum256([]byte("bytecode"))
	if result.BundleSHA256() != hex.EncodeToString(bundleDigest[:]) {
		t.Fatalf("bundle sha = %q", result.BundleSHA256())
	}
	for name, want := range map[string]string{
		"bundle.hbc":                                    "bytecode",
		"drawable-mdpi/src_assets_image.png":            "png",
		"assets/node_modules/@scope/pkg/heading@2x.png": "png2",
	} {
		path := filepath.Join(wantDirectory, filepath.FromSlash(name))
		got, err := os.ReadFile(path)
		if err != nil || string(got) != want {
			t.Fatalf("%s = %q, %v", name, got, err)
		}
		info, _ := os.Stat(path)
		if info.Mode().Perm() != 0o600 {
			t.Fatalf("%s mode = %v", name, info.Mode().Perm())
		}
	}
	if got := testOpenRungOtaStoreEntries(t, storeDir); !reflect.DeepEqual(got, []string{"3-" + archiveSHA256[:16]}) {
		t.Fatalf("store holds %v", got)
	}

	if seen.Method != http.MethodGet || seen.URL.Path != "/api/v1/app-bundle/"+archiveSHA256 ||
		seen.URL.RawQuery != "" {
		t.Fatalf("request = %s %s", seen.Method, seen.URL)
	}
	if seen.Header.Get("Accept-Encoding") != "identity" ||
		seen.Header.Get("X-OpenRung-App-Version") != "1.1.0" ||
		seen.Header.Get("X-OpenRung-Android-API") != "35" {
		t.Fatalf("headers = %v", seen.Header)
	}
}

func TestOpenRungOtaFallsOverToTheNextFront(t *testing.T) {
	signer := newTestOpenRungOtaSigner(0x11)
	archive := testOpenRungOtaGoodArchive(t)
	tampered := append([]byte{}, archive...)
	tampered[len(tampered)-1] ^= 0xff
	for name, firstFront := range map[string]http.HandlerFunc{
		"http error":   func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusBadGateway) },
		"wrong bytes":  testOpenRungOtaServe(tampered),
		"short body":   testOpenRungOtaServe(archive[:len(archive)-1]),
		"longer body":  testOpenRungOtaServe(append(append([]byte{}, archive...), 0)),
		"other object": testOpenRungOtaServe([]byte("<html>not found</html>")),
	} {
		t.Run(name, func(t *testing.T) {
			first := newTestOpenRungOtaFront(t, firstFront)
			second := newTestOpenRungOtaFront(t, testOpenRungOtaServe(archive))
			result := testOpenRungOtaApply(newTestOpenRungOtaOperation(signer, first, second),
				t.TempDir(), signer.envelope(testOpenRungOtaInstallPayload(archive, nil)))
			if !result.Succeeded() || result.Action() != OpenRungOtaActionInstall {
				t.Fatalf("result = %v %q", result.Succeeded(), result.ErrorKind())
			}
			if first.requests.Load() != 1 || second.requests.Load() != 1 {
				t.Fatalf("requests = %d, %d", first.requests.Load(), second.requests.Load())
			}
		})
	}
}

func TestOpenRungOtaRejectsABundleNoFrontServesIntact(t *testing.T) {
	signer := newTestOpenRungOtaSigner(0x11)
	archive := testOpenRungOtaGoodArchive(t)
	tampered := append([]byte{}, archive...)
	tampered[10] ^= 0xff

	storeDir := t.TempDir()
	first := newTestOpenRungOtaFront(t, testOpenRungOtaServe(tampered))
	second := newTestOpenRungOtaFront(t, testOpenRungOtaServe(tampered))
	result := testOpenRungOtaApply(newTestOpenRungOtaOperation(signer, first, second), storeDir,
		signer.envelope(testOpenRungOtaInstallPayload(archive, nil)))
	if result.Succeeded() || result.ErrorKind() != "integrity" || result.Directory() != "" {
		t.Fatalf("result = %v %q %q", result.Succeeded(), result.ErrorKind(), result.Directory())
	}
	if result.Seq() != 3 {
		t.Fatalf("seq = %d", result.Seq())
	}
	if got := testOpenRungOtaStoreEntries(t, storeDir); len(got) != 0 {
		t.Fatalf("store holds %v after a rejected download", got)
	}

	missing := newTestOpenRungOtaFront(t, func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusNotFound)
		_, _ = w.Write([]byte("secret server detail"))
	})
	result = testOpenRungOtaApply(newTestOpenRungOtaOperation(signer, missing), storeDir,
		signer.envelope(testOpenRungOtaInstallPayload(archive, nil)))
	if result.ErrorKind() != "http_status" || result.HTTPStatus() != http.StatusNotFound ||
		strings.Contains(result.ErrorText(), "secret") {
		t.Fatalf("result = %q %d %q", result.ErrorKind(), result.HTTPStatus(), result.ErrorText())
	}
}

func TestOpenRungOtaRequiresAPinnedSignature(t *testing.T) {
	signer := newTestOpenRungOtaSigner(0x11)
	stranger := newTestOpenRungOtaSigner(0x22)
	payload := testOpenRungOtaDescriptorJSON(nil)
	good := signer.envelope(payload)
	var parsed map[string]any
	if err := json.Unmarshal([]byte(good), &parsed); err != nil {
		t.Fatal(err)
	}
	withField := func(key string, value any) string {
		changed := map[string]any{}
		for k, v := range parsed {
			changed[k] = v
		}
		if value == nil {
			delete(changed, key)
		} else {
			changed[key] = value
		}
		encoded, _ := json.Marshal(changed)
		return string(encoded)
	}
	signature := strings.Split(parsed["sig"].(string), ";")[2]
	otherPayload := base64.StdEncoding.EncodeToString(
		[]byte(testOpenRungOtaDescriptorJSON(map[string]any{"seq": 4})))

	for name, envelope := range map[string]string{
		"signed by an unpinned key": stranger.envelope(payload),
		"payload changed":           withField("payload_b64", otherPayload),
		"unsigned":                  withField("sig", nil),
		"empty signature":           withField("sig", ""),
		"wrong scheme":              withField("sig", "rsa;0000000000000000;"+signature),
		"two fields":                withField("sig", "ed25519;"+signature),
		"four fields":               withField("sig", "ed25519;0;"+signature+";x"),
		"signature not base64":      withField("sig", "ed25519;0;!!!!"),
		"signature url-safe base64": withField("sig", "ed25519;0;"+strings.NewReplacer("+", "-", "/", "_").Replace(signature)+"-"),
		"signature too short":       withField("sig", "ed25519;0;"+signature[:40]),
		"payload not base64":        withField("payload_b64", "%%%"),
		"payload missing":           withField("payload_b64", nil),
		"schema missing":            withField("schema", nil),
		"not an object":             `"envelope"`,
		"null":                      `null`,
	} {
		t.Run(name, func(t *testing.T) {
			front := newTestOpenRungOtaFront(t, testOpenRungOtaServe(nil))
			result := testOpenRungOtaApply(newTestOpenRungOtaOperation(signer, front), t.TempDir(), envelope)
			if result.Succeeded() || result.ErrorKind() != "verification" || result.Action() != "" || result.Seq() != 0 {
				t.Fatalf("result = %v %q %q", result.Succeeded(), result.ErrorKind(), result.Action())
			}
			if front.requests.Load() != 0 {
				t.Fatal("an unverified offer reached the network")
			}
		})
	}
}

func TestOpenRungOtaRejectsMalformedSignedDescriptors(t *testing.T) {
	signer := newTestOpenRungOtaSigner(0x11)
	for name, overrides := range map[string]map[string]any{
		"kind missing":            {"kind": testOpenRungOtaAbsent},
		"another kind":            {"kind": "update-manifest"},
		"platform missing":        {"platform": testOpenRungOtaAbsent},
		"build missing":           {"for_build": testOpenRungOtaAbsent},
		"build empty":             {"for_build": ""},
		"build too long":          {"for_build": strings.Repeat("1", 65)},
		"build not a string":      {"for_build": 23},
		"seq missing":             {"seq": testOpenRungOtaAbsent},
		"seq zero":                {"seq": 0},
		"seq negative":            {"seq": -1},
		"seq fractional":          {"seq": 3.5},
		"seq a string":            {"seq": "3"},
		"seq beyond 2^53":         {"seq": json.RawMessage("9007199254740993")},
		"sha256 missing":          {"sha256": testOpenRungOtaAbsent},
		"sha256 uppercase":        {"sha256": strings.Repeat("AB", 32)},
		"sha256 short":            {"sha256": strings.Repeat("ab", 31)},
		"sha256 not hex":          {"sha256": strings.Repeat("zz", 32)},
		"sha256 a number":         {"sha256": 5},
		"size missing":            {"size": testOpenRungOtaAbsent},
		"size zero":               {"size": 0},
		"size over the cap":       {"size": openRungOtaMaxArchiveBytes + 1},
		"tombstone with a size":   {"sha256": nil},
		"canary not a boolean":    {"canary": "yes"},
		"schema missing":          {"schema": testOpenRungOtaAbsent},
		"unknown schema, no kind": {"schema": 2, "kind": testOpenRungOtaAbsent},
	} {
		t.Run(name, func(t *testing.T) {
			front := newTestOpenRungOtaFront(t, testOpenRungOtaServe(nil))
			result := testOpenRungOtaApply(newTestOpenRungOtaOperation(signer, front), t.TempDir(),
				signer.envelope(testOpenRungOtaDescriptorJSON(overrides)))
			if result.Succeeded() || result.ErrorKind() != "verification" {
				t.Fatalf("result = %v %q %q", result.Succeeded(), result.ErrorKind(), result.Action())
			}
			if front.requests.Load() != 0 {
				t.Fatal("a malformed descriptor reached the network")
			}
		})
	}
	t.Run("not json", func(t *testing.T) {
		result := testOpenRungOtaApply(newTestOpenRungOtaOperation(signer), t.TempDir(),
			signer.envelope("not json"))
		if result.ErrorKind() != "verification" {
			t.Fatalf("error kind = %q", result.ErrorKind())
		}
	})
}

func TestOpenRungOtaIgnoresDescriptorsForOtherInstalls(t *testing.T) {
	signer := newTestOpenRungOtaSigner(0x11)
	for name, test := range map[string]struct {
		overrides      map[string]any
		highestSeenSeq int64
	}{
		"other platform":         {overrides: map[string]any{"platform": "ios"}},
		"unknown platform":       {overrides: map[string]any{"platform": "desktop"}},
		"other build number":     {overrides: map[string]any{"for_build": "1.1.0+24"}},
		"other version":          {overrides: map[string]any{"for_build": "1.0.2+23"}},
		"sequence already seen":  {highestSeenSeq: 3},
		"older sequence":         {highestSeenSeq: 9},
		"canary without preview": {overrides: map[string]any{"canary": true}},
		"schema from the future": {overrides: map[string]any{"schema": 2}},
	} {
		t.Run(name, func(t *testing.T) {
			front := newTestOpenRungOtaFront(t, testOpenRungOtaServe(nil))
			storeDir := filepath.Join(t.TempDir(), "ota")
			operation := newTestOpenRungOtaOperation(signer, front)
			defer operation.Close()
			result := operation.Apply(
				"["+signer.envelope(testOpenRungOtaDescriptorJSON(test.overrides))+"]",
				testOpenRungOtaBuild, test.highestSeenSeq, false, storeDir,
			)
			if !result.Succeeded() || result.Action() != OpenRungOtaActionNone || result.Seq() != 0 {
				t.Fatalf("result = %v %q %q", result.Succeeded(), result.Action(), result.ErrorKind())
			}
			if front.requests.Load() != 0 {
				t.Fatal("an offer for another install reached the network")
			}
			if _, err := os.Stat(storeDir); !os.IsNotExist(err) {
				t.Fatal("an ignored offer created the store directory")
			}
		})
	}
	t.Run("empty list", func(t *testing.T) {
		result := testOpenRungOtaApply(newTestOpenRungOtaOperation(signer), t.TempDir())
		if !result.Succeeded() || result.Action() != OpenRungOtaActionNone {
			t.Fatalf("result = %v %q", result.Succeeded(), result.Action())
		}
	})
	t.Run("envelope schema from the future", func(t *testing.T) {
		result := testOpenRungOtaApply(newTestOpenRungOtaOperation(signer), t.TempDir(),
			`{"schema":2,"payload_b64":"AA==","sig":"x"}`)
		if !result.Succeeded() || result.Action() != OpenRungOtaActionNone {
			t.Fatalf("result = %v %q %q", result.Succeeded(), result.Action(), result.ErrorKind())
		}
	})
}

func TestOpenRungOtaCanaryNeedsThePreviewSwitch(t *testing.T) {
	signer := newTestOpenRungOtaSigner(0x11)
	archive := testOpenRungOtaGoodArchive(t)
	front := newTestOpenRungOtaFront(t, testOpenRungOtaServe(archive))
	operation := newTestOpenRungOtaOperation(signer, front)
	defer operation.Close()
	result := operation.Apply(
		"["+signer.envelope(testOpenRungOtaInstallPayload(archive, map[string]any{"canary": true}))+"]",
		testOpenRungOtaBuild, 0, true, t.TempDir(),
	)
	if !result.Succeeded() || result.Action() != OpenRungOtaActionInstall || !result.Canary() {
		t.Fatalf("result = %v %q canary=%v", result.Succeeded(), result.Action(), result.Canary())
	}
}

func TestOpenRungOtaTombstoneNeedsNoDownload(t *testing.T) {
	signer := newTestOpenRungOtaSigner(0x11)
	front := newTestOpenRungOtaFront(t, testOpenRungOtaServe(nil))
	storeDir := filepath.Join(t.TempDir(), "ota")
	result := testOpenRungOtaApply(newTestOpenRungOtaOperation(signer, front), storeDir,
		signer.envelope(testOpenRungOtaDescriptorJSON(map[string]any{
			"seq": 5, "sha256": nil, "size": testOpenRungOtaAbsent,
		})))
	if !result.Succeeded() || result.Action() != OpenRungOtaActionTombstone || result.Seq() != 5 {
		t.Fatalf("result = %v %q seq=%d %q", result.Succeeded(), result.Action(), result.Seq(), result.ErrorKind())
	}
	if result.Directory() != "" || result.BundlePath() != "" || front.requests.Load() != 0 {
		t.Fatalf("tombstone touched storage or network: %q", result.Directory())
	}
}

func TestOpenRungOtaPicksTheNewestApplicableDescriptor(t *testing.T) {
	signer := newTestOpenRungOtaSigner(0x11)
	stranger := newTestOpenRungOtaSigner(0x22)
	archive := testOpenRungOtaGoodArchive(t)
	front := newTestOpenRungOtaFront(t, testOpenRungOtaServe(archive))
	operation := newTestOpenRungOtaOperation(signer, front)
	defer operation.Close()
	offers := []string{
		signer.envelope(testOpenRungOtaDescriptorJSON(map[string]any{"seq": 4, "sha256": nil, "size": testOpenRungOtaAbsent})),
		signer.envelope(testOpenRungOtaInstallPayload(archive, map[string]any{"seq": 6})),
		signer.envelope(testOpenRungOtaDescriptorJSON(map[string]any{"seq": 9, "for_build": "1.2.0+30"})),
		signer.envelope(testOpenRungOtaDescriptorJSON(map[string]any{"seq": 8, "canary": true})),
		stranger.envelope(testOpenRungOtaDescriptorJSON(map[string]any{"seq": 99})),
		signer.envelope(testOpenRungOtaDescriptorJSON(map[string]any{"seq": 5})),
	}
	result := operation.Apply("["+strings.Join(offers, ",")+"]", testOpenRungOtaBuild, 4, false, t.TempDir())
	if !result.Succeeded() || result.Action() != OpenRungOtaActionInstall || result.Seq() != 6 {
		t.Fatalf("result = %v %q seq=%d %q", result.Succeeded(), result.Action(), result.Seq(), result.ErrorKind())
	}
}

func TestOpenRungOtaABadEntryIsAnErrorOnlyWhenNothingApplies(t *testing.T) {
	signer := newTestOpenRungOtaSigner(0x11)
	stranger := newTestOpenRungOtaSigner(0x22)
	result := testOpenRungOtaApply(newTestOpenRungOtaOperation(signer), t.TempDir(),
		signer.envelope(testOpenRungOtaDescriptorJSON(map[string]any{"platform": "ios"})),
		stranger.envelope(testOpenRungOtaDescriptorJSON(nil)),
	)
	if result.Succeeded() || result.ErrorKind() != "verification" {
		t.Fatalf("result = %v %q", result.Succeeded(), result.ErrorKind())
	}
}

func TestOpenRungOtaRejectsUnsafeArchives(t *testing.T) {
	signer := newTestOpenRungOtaSigner(0x11)
	bundle := testOpenRungOtaEntry{name: "bundle.hbc", body: "bytecode"}
	many := []testOpenRungOtaEntry{bundle}
	for index := 0; index < openRungOtaMaxEntries; index++ {
		many = append(many, testOpenRungOtaEntry{name: fmt.Sprintf("assets/%d.png", index), body: "x"})
	}
	for name, entries := range map[string][]testOpenRungOtaEntry{
		"parent path":         {bundle, {name: "../escape", body: "x"}},
		"nested parent path":  {bundle, {name: "assets/../../escape", body: "x"}},
		"absolute path":       {bundle, {name: "/tmp/escape", body: "x"}},
		"backslash path":      {bundle, {name: `assets\..\escape`, body: "x"}},
		"drive path":          {bundle, {name: "C:escape", body: "x"}},
		"empty component":     {bundle, {name: "assets//x.png", body: "x"}},
		"dot component":       {bundle, {name: "assets/./x.png", body: "x"}},
		"control character":   {bundle, {name: "assets/x\n.png", body: "x"}},
		"overlong name":       {bundle, {name: "assets/" + strings.Repeat("a", openRungOtaMaxEntryNameLen), body: "x"}},
		"symbolic link":       {bundle, {name: "link", typeflag: tar.TypeSymlink, linkname: "/etc/passwd"}},
		"hard link":           {bundle, {name: "link", typeflag: tar.TypeLink, linkname: "bundle.hbc"}},
		"device":              {bundle, {name: "device", typeflag: tar.TypeChar}},
		"fifo":                {bundle, {name: "fifo", typeflag: tar.TypeFifo}},
		"same file twice":     {bundle, {name: "bundle.hbc", body: "other"}},
		"file under a file":   {bundle, {name: "bundle.hbc/x", body: "x"}},
		"no bundle":           {{name: "assets/x.png", body: "x"}},
		"bundle in a folder":  {{name: "nested/bundle.hbc", body: "bytecode"}},
		"empty bundle":        {{name: "bundle.hbc", body: ""}},
		"bundle is a folder":  {{name: "bundle.hbc/", typeflag: tar.TypeDir}},
		"root is not a dir":   {bundle, {name: ".", body: "x"}},
		"too many entries":    many,
		"unpacks too large":   {bundle, {name: "big", body: strings.Repeat("\x00", openRungOtaMaxUnpackedBytes)}},
		"empty archive":       {},
		"link named a bundle": {{name: "bundle.hbc", typeflag: tar.TypeSymlink, linkname: "/etc/hosts"}},
	} {
		t.Run(name, func(t *testing.T) {
			archive := testOpenRungOtaArchive(t, entries...)
			front := newTestOpenRungOtaFront(t, testOpenRungOtaServe(archive))
			outside := t.TempDir()
			storeDir := filepath.Join(outside, "nested", "ota")
			result := testOpenRungOtaApply(newTestOpenRungOtaOperation(signer, front), storeDir,
				signer.envelope(testOpenRungOtaInstallPayload(archive, nil)))
			if result.Succeeded() || result.ErrorKind() != "archive" || result.Directory() != "" {
				t.Fatalf("result = %v %q %q", result.Succeeded(), result.ErrorKind(), result.Directory())
			}
			if result.Seq() != 3 || result.Action() != "" {
				t.Fatalf("a failed install must name its sequence: seq=%d action=%q", result.Seq(), result.Action())
			}
			if got := testOpenRungOtaStoreEntries(t, storeDir); len(got) != 0 {
				t.Fatalf("store holds %v after a rejected archive", got)
			}
			for _, escaped := range []string{
				filepath.Join(outside, "escape"),
				filepath.Join(outside, "nested", "escape"),
			} {
				if _, err := os.Stat(escaped); !os.IsNotExist(err) {
					t.Fatalf("%s was written outside the store", escaped)
				}
			}
		})
	}
	t.Run("not gzip", func(t *testing.T) {
		archive := []byte("plain bytes, the right hash, the wrong format")
		front := newTestOpenRungOtaFront(t, testOpenRungOtaServe(archive))
		result := testOpenRungOtaApply(newTestOpenRungOtaOperation(signer, front), t.TempDir(),
			signer.envelope(testOpenRungOtaInstallPayload(archive, nil)))
		if result.ErrorKind() != "archive" {
			t.Fatalf("error kind = %q", result.ErrorKind())
		}
	})
	t.Run("truncated tar", func(t *testing.T) {
		var buffer bytes.Buffer
		compressed := gzip.NewWriter(&buffer)
		writer := tar.NewWriter(compressed)
		_ = writer.WriteHeader(&tar.Header{Name: "bundle.hbc", Typeflag: tar.TypeReg, Size: 100, Mode: 0o644})
		_, _ = writer.Write([]byte("short"))
		_ = compressed.Close()
		archive := buffer.Bytes()
		front := newTestOpenRungOtaFront(t, testOpenRungOtaServe(archive))
		result := testOpenRungOtaApply(newTestOpenRungOtaOperation(signer, front), t.TempDir(),
			signer.envelope(testOpenRungOtaInstallPayload(archive, nil)))
		if result.ErrorKind() != "archive" {
			t.Fatalf("error kind = %q", result.ErrorKind())
		}
	})
}

func TestOpenRungOtaReplacesAnEarlierCopyAndClearsLeftovers(t *testing.T) {
	signer := newTestOpenRungOtaSigner(0x11)
	archive := testOpenRungOtaGoodArchive(t)
	digest := sha256.Sum256(archive)
	revision := "3-" + hex.EncodeToString(digest[:])[:16]
	storeDir := t.TempDir()
	if err := os.MkdirAll(filepath.Join(storeDir, revision), 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(storeDir, revision, "stale"), []byte("x"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Join(storeDir, openRungOtaIncomingPrefix+"old", "assets"), 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(filepath.Join(storeDir, "2-0000000000000000"), 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(storeDir, "state.json"), []byte("{}"), 0o600); err != nil {
		t.Fatal(err)
	}

	front := newTestOpenRungOtaFront(t, testOpenRungOtaServe(archive))
	result := testOpenRungOtaApply(newTestOpenRungOtaOperation(signer, front), storeDir,
		signer.envelope(testOpenRungOtaInstallPayload(archive, nil)))
	if !result.Succeeded() {
		t.Fatalf("error kind = %q", result.ErrorKind())
	}
	want := []string{"2-0000000000000000", revision, "state.json"}
	if got := testOpenRungOtaStoreEntries(t, storeDir); !reflect.DeepEqual(got, want) {
		t.Fatalf("store holds %v, want %v", got, want)
	}
	if _, err := os.Stat(filepath.Join(storeDir, revision, "stale")); !os.IsNotExist(err) {
		t.Fatal("the earlier copy of the revision was not replaced")
	}
}

func TestOpenRungOtaValidatesItsArguments(t *testing.T) {
	signer := newTestOpenRungOtaSigner(0x11)
	envelope := signer.envelope(testOpenRungOtaDescriptorJSON(nil))
	absolute := t.TempDir()
	tooMany := strings.TrimSuffix(strings.Repeat(envelope+",", openRungOtaMaxOffers+1), ",")
	for name, test := range map[string]struct {
		offers, build, storeDir string
		highestSeenSeq          int64
	}{
		"empty build":         {offers: "[" + envelope + "]", storeDir: absolute},
		"overlong build":      {offers: "[" + envelope + "]", build: strings.Repeat("1", 65), storeDir: absolute},
		"relative store":      {offers: "[" + envelope + "]", build: testOpenRungOtaBuild, storeDir: "ota"},
		"empty store":         {offers: "[" + envelope + "]", build: testOpenRungOtaBuild},
		"unclean store":       {offers: "[" + envelope + "]", build: testOpenRungOtaBuild, storeDir: absolute + "/../x"},
		"negative sequence":   {offers: "[" + envelope + "]", build: testOpenRungOtaBuild, storeDir: absolute, highestSeenSeq: -1},
		"a single envelope":   {offers: envelope, build: testOpenRungOtaBuild, storeDir: absolute},
		"not json":            {offers: "[", build: testOpenRungOtaBuild, storeDir: absolute},
		"empty":               {offers: "", build: testOpenRungOtaBuild, storeDir: absolute},
		"trailing data":       {offers: "[] []", build: testOpenRungOtaBuild, storeDir: absolute},
		"too many envelopes":  {offers: "[" + tooMany + "]", build: testOpenRungOtaBuild, storeDir: absolute},
		"too large":           {offers: "[" + strings.Repeat(" ", openRungOtaMaxOffersBytes) + "]", build: testOpenRungOtaBuild, storeDir: absolute},
		"invalid utf-8":       {offers: "[\"\xff\"]", build: testOpenRungOtaBuild, storeDir: absolute},
		"null instead of [ ]": {offers: "null", build: testOpenRungOtaBuild, storeDir: absolute},
	} {
		t.Run(name, func(t *testing.T) {
			operation := newTestOpenRungOtaOperation(signer)
			defer operation.Close()
			result := operation.Apply(test.offers, test.build, test.highestSeenSeq, false, test.storeDir)
			if name == "null instead of [ ]" {
				if !result.Succeeded() || result.Action() != OpenRungOtaActionNone {
					t.Fatalf("result = %v %q", result.Succeeded(), result.ErrorKind())
				}
				return
			}
			if result.Succeeded() || result.ErrorKind() != "validation" {
				t.Fatalf("result = %v %q", result.Succeeded(), result.ErrorKind())
			}
		})
	}
}

func TestOpenRungOtaOperationIsSingleUseAndCancelable(t *testing.T) {
	signer := newTestOpenRungOtaSigner(0x11)
	archive := testOpenRungOtaGoodArchive(t)
	envelope := "[" + signer.envelope(testOpenRungOtaInstallPayload(archive, nil)) + "]"

	front := newTestOpenRungOtaFront(t, testOpenRungOtaServe(archive))
	operation := newTestOpenRungOtaOperation(signer, front)
	if result := operation.Apply(envelope, testOpenRungOtaBuild, 0, false, t.TempDir()); !result.Succeeded() {
		t.Fatalf("first apply: %q", result.ErrorKind())
	}
	if result := operation.Apply(envelope, testOpenRungOtaBuild, 0, false, t.TempDir()); result.Succeeded() ||
		result.ErrorKind() != "validation" {
		t.Fatalf("second apply = %v %q", result.Succeeded(), result.ErrorKind())
	}
	operation.Close()
	operation.Close()

	closed := newTestOpenRungOtaOperation(signer, front)
	closed.Close()
	if result := closed.Apply(envelope, testOpenRungOtaBuild, 0, false, t.TempDir()); result.ErrorKind() != "cancelled" {
		t.Fatalf("apply after close = %q", result.ErrorKind())
	}

	started := make(chan struct{})
	stalled := newTestOpenRungOtaFront(t, func(w http.ResponseWriter, r *http.Request) {
		close(started)
		<-r.Context().Done()
	})
	inFlight := newTestOpenRungOtaOperation(signer, stalled, front)
	storeDir := t.TempDir()
	results := make(chan *OpenRungOtaResult, 1)
	go func() {
		results <- inFlight.Apply(envelope, testOpenRungOtaBuild, 0, false, storeDir)
	}()
	<-started
	inFlight.Close()
	select {
	case result := <-results:
		if result.Succeeded() || result.ErrorKind() != "cancelled" {
			t.Fatalf("cancelled apply = %v %q", result.Succeeded(), result.ErrorKind())
		}
	case <-time.After(5 * time.Second):
		t.Fatal("Close did not cancel the download")
	}
	if front.requests.Load() != 1 {
		t.Fatal("a cancelled offer went on to the next front")
	}
	if got := testOpenRungOtaStoreEntries(t, storeDir); len(got) != 0 {
		t.Fatalf("store holds %v after a cancelled offer", got)
	}

	var missing *OpenRungOtaResult
	if missing.Succeeded() || missing.Action() != "" || missing.Seq() != 0 || missing.Directory() != "" ||
		missing.BundlePath() != "" || missing.BundleSHA256() != "" || missing.ArchiveSHA256() != "" ||
		missing.ErrorKind() != "" || missing.ErrorText() != "" || missing.HTTPStatus() != 0 || missing.Canary() {
		t.Fatal("a nil result must read as empty")
	}
}

type testOpenRungOtaVectors struct {
	TestKey struct {
		SeedB64      string `json:"seed_b64"`
		PublicKeyHex string `json:"public_key_hex"`
		KeyID        string `json:"key_id"`
	} `json:"test_key"`
	Vectors []struct {
		Name         string `json:"name"`
		PayloadJSON  string `json:"payload_json"`
		PayloadB64   string `json:"payload_b64"`
		Sig          string `json:"sig"`
		EnvelopeJSON string `json:"envelope_json"`
	} `json:"vectors"`
}

func loadTestOpenRungOtaVectors(t *testing.T) testOpenRungOtaVectors {
	t.Helper()
	raw, err := os.ReadFile(filepath.Join("..", "..", "testdata", "ota_descriptor_vectors.json"))
	if err != nil {
		t.Fatal(err)
	}
	var vectors testOpenRungOtaVectors
	if err := json.Unmarshal(raw, &vectors); err != nil {
		t.Fatal(err)
	}
	return vectors
}

// The committed vectors are what a descriptor signer in any language has to
// reproduce: Ed25519 is deterministic, so the same seed and payload bytes give
// the same signature.
func TestOpenRungOtaCommittedVectorsVerify(t *testing.T) {
	vectors := loadTestOpenRungOtaVectors(t)
	seed, err := base64.StdEncoding.DecodeString(vectors.TestKey.SeedB64)
	if err != nil || len(seed) != ed25519.SeedSize {
		t.Fatalf("test seed: %v", err)
	}
	private := ed25519.NewKeyFromSeed(seed)
	public := private.Public().(ed25519.PublicKey)
	if hex.EncodeToString(public) != vectors.TestKey.PublicKeyHex {
		t.Fatal("test public key does not derive from the test seed")
	}
	keyDigest := sha256.Sum256(public)
	if hex.EncodeToString(keyDigest[:8]) != vectors.TestKey.KeyID {
		t.Fatal("test key id does not derive from the test public key")
	}
	keys := openRungOtaPinnedKeys([]string{vectors.TestKey.PublicKeyHex})

	want := map[string]openRungOtaDescriptor{
		"install": {
			platform: "android", build: "9.9.9+999", seq: 7, size: 1234,
			sha256: "4bf5122f344554c53bde2ebb8cd2b7e3d1600ad631c385a5d7cce23c7785459a",
		},
		"tombstone": {platform: "ios", build: "9.9.9+999", seq: 8, tombstone: true},
	}
	if len(vectors.Vectors) != len(want) {
		t.Fatalf("%d vectors, want %d", len(vectors.Vectors), len(want))
	}
	for _, vector := range vectors.Vectors {
		t.Run(vector.Name, func(t *testing.T) {
			if base64.StdEncoding.EncodeToString([]byte(vector.PayloadJSON)) != vector.PayloadB64 {
				t.Fatal("payload_b64 is not payload_json")
			}
			signature := base64.StdEncoding.EncodeToString(ed25519.Sign(private, []byte(vector.PayloadJSON)))
			if vector.Sig != "ed25519;"+vectors.TestKey.KeyID+";"+signature {
				t.Fatal("sig is not the test key's signature over payload_json")
			}
			var envelope map[string]any
			if err := json.Unmarshal([]byte(vector.EnvelopeJSON), &envelope); err != nil ||
				envelope["payload_b64"] != vector.PayloadB64 || envelope["sig"] != vector.Sig {
				t.Fatalf("envelope_json disagrees with payload_b64 and sig: %v", err)
			}
			descriptor, err := verifyOpenRungOtaEnvelope(json.RawMessage(vector.EnvelopeJSON), keys)
			if err != nil || descriptor == nil {
				t.Fatalf("vector does not verify: %v", err)
			}
			if *descriptor != want[vector.Name] {
				t.Fatalf("descriptor = %+v, want %+v", *descriptor, want[vector.Name])
			}
		})
	}
}

func TestOpenRungOtaReportsAFailedMoveIntoPlace(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("root removes a read-only directory's contents")
	}
	signer := newTestOpenRungOtaSigner(0x11)
	archive := testOpenRungOtaGoodArchive(t)
	digest := sha256.Sum256(archive)
	revision := "3-" + hex.EncodeToString(digest[:])[:16]
	storeDir := t.TempDir()
	locked := filepath.Join(storeDir, revision, "locked")
	if err := os.MkdirAll(locked, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(locked, "kept"), []byte("x"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(locked, 0o500); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.Chmod(locked, 0o700) })

	front := newTestOpenRungOtaFront(t, testOpenRungOtaServe(archive))
	result := testOpenRungOtaApply(newTestOpenRungOtaOperation(signer, front), storeDir,
		signer.envelope(testOpenRungOtaInstallPayload(archive, nil)))
	if result.Succeeded() || result.ErrorKind() != "storage" ||
		result.Directory() != "" || result.BundlePath() != "" {
		t.Fatalf("result = %v %q %q", result.Succeeded(), result.ErrorKind(), result.BundlePath())
	}
	if got := testOpenRungOtaStoreEntries(t, storeDir); !reflect.DeepEqual(got, []string{revision}) {
		t.Fatalf("store holds %v after a failed move", got)
	}
}

func TestOpenRungOtaChecksTheGzipTrailer(t *testing.T) {
	signer := newTestOpenRungOtaSigner(0x11)
	good := testOpenRungOtaGoodArchive(t)
	for name, offset := range map[string]int{
		"checksum": len(good) - 8,
		"length":   len(good) - 1,
	} {
		t.Run(name, func(t *testing.T) {
			archive := append([]byte{}, good...)
			archive[offset] ^= 0xff
			front := newTestOpenRungOtaFront(t, testOpenRungOtaServe(archive))
			storeDir := t.TempDir()
			result := testOpenRungOtaApply(newTestOpenRungOtaOperation(signer, front), storeDir,
				signer.envelope(testOpenRungOtaInstallPayload(archive, nil)))
			if result.Succeeded() || result.ErrorKind() != "archive" {
				t.Fatalf("result = %v %q", result.Succeeded(), result.ErrorKind())
			}
			if got := testOpenRungOtaStoreEntries(t, storeDir); len(got) != 0 {
				t.Fatalf("store holds %v after a rejected archive", got)
			}
		})
	}
}

type testOpenRungOtaFailingWriter struct {
	accept int
	err    error
}

func (w *testOpenRungOtaFailingWriter) Write(data []byte) (int, error) {
	if len(data) <= w.accept {
		w.accept -= len(data)
		return len(data), nil
	}
	written := w.accept
	w.accept = 0
	return written, w.err
}

func TestOpenRungOtaTellsAFullVolumeFromABadArchive(t *testing.T) {
	kindOf := func(err error) string {
		return classifyOpenRungBrokerError(nil, err).errorKind
	}
	for name, writer := range map[string]*testOpenRungOtaFailingWriter{
		"write error": {accept: 3, err: fmt.Errorf("no space left on device")},
		"short write": {accept: 3},
	} {
		if _, err := copyOpenRungOtaEntry(writer, strings.NewReader("bytecode"), 8); kindOf(err) != "storage" {
			t.Fatalf("%s: kind = %q, want storage", name, kindOf(err))
		}
	}
	var sink bytes.Buffer
	if _, err := copyOpenRungOtaEntry(&sink, strings.NewReader("short"), 8); kindOf(err) != "archive" {
		t.Fatalf("truncated source: kind = %q, want archive", kindOf(err))
	}
	sink.Reset()
	digest, err := copyOpenRungOtaEntry(&sink, strings.NewReader("bytecode and more"), 8)
	want := sha256.Sum256([]byte("bytecode"))
	if err != nil || sink.String() != "bytecode" || digest != hex.EncodeToString(want[:]) {
		t.Fatalf("copy = %q %q %v", sink.String(), digest, err)
	}
}

// testdata/ota_tool_archive.tar.gz is written by scripts/ota.mjs, the tool that builds the
// archives an operator signs. Its own test pins the tar inside to what the tool writes today, so
// this proves the binding unpacks the tool's format, long names included.
func TestOpenRungOtaUnpacksTheBuildToolsArchive(t *testing.T) {
	archive, err := os.ReadFile(filepath.Join("..", "..", "testdata", "ota_tool_archive.tar.gz"))
	if err != nil {
		t.Fatal(err)
	}
	destination := t.TempDir()
	bundleSHA256, err := unpackOpenRungOtaArchive(archive, destination)
	if err != nil {
		t.Fatalf("unpack: %v", err)
	}
	bundleDigest := sha256.Sum256([]byte("bytecode"))
	if bundleSHA256 != hex.EncodeToString(bundleDigest[:]) {
		t.Fatalf("bundle sha = %q", bundleSHA256)
	}
	longName := "assets/node_modules/@scope/" + strings.Repeat("deep/", 14) + "heading@2x.png"
	if len(longName) <= 100 {
		t.Fatal("the fixture must hold a name too long for one tar name field")
	}
	for name, want := range map[string]string{
		"bundle.hbc":                         "bytecode",
		"drawable-mdpi/src_assets_image.png": "png",
		longName:                             "a name longer than one hundred bytes",
		"raw/empty.xml":                      "",
	} {
		got, err := os.ReadFile(filepath.Join(destination, filepath.FromSlash(name)))
		if err != nil || string(got) != want {
			t.Fatalf("%s = %q, %v", name, got, err)
		}
	}
}
