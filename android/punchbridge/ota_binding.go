package libbox

import (
	"archive/tar"
	"bytes"
	"compress/gzip"
	"context"
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/openrung/openrung/brokerapi"
)

// An over-the-air UI bundle is one archive of Hermes bytecode and its assets,
// built for exactly one platform and native build. A signed descriptor
// authorizes it; this file checks the descriptor, fetches the archive by its
// hash from the pinned broker fronts and unpacks it. Which bundle the app then
// loads, and going back to the built-in one, belong to the host.
const (
	openRungOtaBundlePath       = "/api/v1/app-bundle/"
	openRungOtaBundleFileName   = "bundle.hbc"
	openRungOtaDescriptorKind   = "ota-bundle"
	openRungOtaMaxOffersBytes   = 64 << 10
	openRungOtaMaxOffers        = 8
	openRungOtaMaxArchiveBytes  = 8 << 20
	openRungOtaMaxUnpackedBytes = 32 << 20
	openRungOtaMaxEntries       = 512
	openRungOtaMaxEntryNameLen  = 512
	openRungOtaMaxBuildLen      = 64
	openRungOtaMaxSeq           = 1 << 53
	openRungOtaDownloadTimeout  = 2 * time.Minute
	openRungOtaIncomingPrefix   = ".incoming-"

	// OpenRungOtaActionNone means no descriptor in the offer is for this
	// install: another platform or build, a sequence number already seen, or a
	// canary on an install without the preview switch.
	OpenRungOtaActionNone = "none"
	// OpenRungOtaActionInstall means the archive is unpacked in Directory.
	OpenRungOtaActionInstall = "install"
	// OpenRungOtaActionTombstone means the signer withdrew OTA bundles for this
	// build: the host goes back to the bundle inside the app.
	OpenRungOtaActionTombstone = "tombstone"
)

// openRungOtaFrontBaseURLs is the ordered, pinned set of origins a bundle may
// come from. The path is derived from the signed hash; nothing in an offer can
// name a host.
var openRungOtaFrontBaseURLs = []string{
	"https://d2r7mdpyevvs1m.cloudfront.net",
	"https://broker.openrung.org",
}

// openRungOtaSigningKeys pins the Ed25519 public keys (lowercase hex) that may
// authorize a bundle. It is a separate key from every other OpenRung signing
// key and is held offline. While the list is empty no offer verifies, so the
// feature is off.
var openRungOtaSigningKeys = []string{}

// OpenRungOtaOperation is one cancelable bundle offer. It is single-use:
// Apply may be called once. Close may run concurrently with it and is
// idempotent.
type OpenRungOtaOperation interface {
	// Apply takes the update manifest's `ota` list verbatim (a JSON array of
	// signed envelopes) and acts on the newest descriptor that is for this
	// platform and build. build is "<version>+<build number>". highestSeenSeq
	// is the highest sequence number the host has acted on for this build, 0
	// for none. storeDir is an absolute, app-private directory; the host runs
	// one offer at a time for it.
	Apply(
		offersJSON, build string,
		highestSeenSeq int64,
		canaryEnabled bool,
		storeDir string,
	) *OpenRungOtaResult
	Close()
}

// OpenRungOtaResult reports what Apply did. A failed result changes nothing
// the host should act on: the app keeps the bundle it has.
type OpenRungOtaResult struct {
	outcome       openRungBrokerOutcome
	action        string
	seq           int64
	canary        bool
	archiveSHA256 string
	bundleSHA256  string
	directory     string
	bundlePath    string
}

func (r *OpenRungOtaResult) Succeeded() bool {
	return r != nil && r.outcome.succeeded
}

func (r *OpenRungOtaResult) ErrorKind() string {
	if r == nil {
		return ""
	}
	return r.outcome.errorKind
}

func (r *OpenRungOtaResult) ErrorText() string {
	if r == nil {
		return ""
	}
	return r.outcome.errorText
}

func (r *OpenRungOtaResult) HTTPStatus() int32 {
	if r == nil {
		return 0
	}
	return r.outcome.httpStatus
}

// Action is one of the OpenRungOtaAction constants, or "" on failure.
func (r *OpenRungOtaResult) Action() string {
	if r == nil {
		return ""
	}
	return r.action
}

// Seq is the chosen descriptor's sequence number: for install and tombstone,
// and for a failure that came after a descriptor was chosen. Otherwise 0.
func (r *OpenRungOtaResult) Seq() int64 {
	if r == nil {
		return 0
	}
	return r.seq
}

func (r *OpenRungOtaResult) Canary() bool {
	return r != nil && r.canary
}

func (r *OpenRungOtaResult) ArchiveSHA256() string {
	if r == nil {
		return ""
	}
	return r.archiveSHA256
}

// BundleSHA256 is the hash of the unpacked bytecode file, for the host to
// check again before it loads the file.
func (r *OpenRungOtaResult) BundleSHA256() string {
	if r == nil {
		return ""
	}
	return r.bundleSHA256
}

func (r *OpenRungOtaResult) Directory() string {
	if r == nil {
		return ""
	}
	return r.directory
}

func (r *OpenRungOtaResult) BundlePath() string {
	if r == nil {
		return ""
	}
	return r.bundlePath
}

type openRungOtaOperation struct {
	state         *openRungBrokerOperation
	platform      string
	client        *http.Client
	keys          []ed25519.PublicKey
	frontBaseURLs []string
}

// NewOpenRungOtaOperationForAndroid accepts descriptors for the android
// platform only.
func NewOpenRungOtaOperationForAndroid(appVersion, apiLevel string) OpenRungOtaOperation {
	return newOpenRungOtaOperation("android", brokerapi.Options{
		AppVersion:      appVersion,
		Platform:        brokerapi.PlatformAndroid,
		PlatformVersion: apiLevel,
	})
}

// NewOpenRungOtaOperationForIOS accepts descriptors for the ios platform only.
func NewOpenRungOtaOperationForIOS(appVersion, osVersion string) OpenRungOtaOperation {
	return newOpenRungOtaOperation("ios", brokerapi.Options{
		AppVersion:      appVersion,
		Platform:        brokerapi.PlatformIOS,
		PlatformVersion: osVersion,
	})
}

func newOpenRungOtaOperation(platform string, options brokerapi.Options) *openRungOtaOperation {
	ctx, cancel := context.WithCancel(context.Background())
	return &openRungOtaOperation{
		state: &openRungBrokerOperation{
			ctx:       ctx,
			cancel:    cancel,
			options:   options,
			closeDone: make(chan struct{}),
		},
		platform:      platform,
		client:        brokerapi.NewHTTPClient(openRungOtaDownloadTimeout),
		keys:          openRungOtaPinnedKeys(openRungOtaSigningKeys),
		frontBaseURLs: openRungOtaFrontBaseURLs,
	}
}

func openRungOtaPinnedKeys(encoded []string) []ed25519.PublicKey {
	keys := make([]ed25519.PublicKey, 0, len(encoded))
	for _, value := range encoded {
		raw, err := hex.DecodeString(value)
		if err != nil || len(raw) != ed25519.PublicKeySize {
			continue
		}
		keys = append(keys, ed25519.PublicKey(raw))
	}
	return keys
}

func (o *openRungOtaOperation) Close() {
	if o == nil {
		return
	}
	o.state.Close()
}

func (o *openRungOtaOperation) Apply(
	offersJSON, build string,
	highestSeenSeq int64,
	canaryEnabled bool,
	storeDir string,
) *OpenRungOtaResult {
	if o == nil {
		return failedOpenRungOtaResult(nil, openRungClassifiedError("validation"))
	}
	ctx, done, err := o.state.begin()
	if err != nil {
		return failedOpenRungOtaResult(ctx, err)
	}
	defer close(done)

	if build == "" || len(build) > openRungOtaMaxBuildLen || highestSeenSeq < 0 ||
		!filepath.IsAbs(storeDir) || filepath.Clean(storeDir) != storeDir {
		return failedOpenRungOtaResult(ctx, openRungClassifiedError("validation"))
	}
	descriptor, err := selectOpenRungOtaDescriptor(
		offersJSON, o.keys, o.platform, build, highestSeenSeq, canaryEnabled,
	)
	if err != nil {
		return failedOpenRungOtaResult(ctx, err)
	}
	if descriptor == nil {
		return &OpenRungOtaResult{
			outcome: successfulOpenRungBrokerOutcome(),
			action:  OpenRungOtaActionNone,
		}
	}
	if descriptor.tombstone {
		return &OpenRungOtaResult{
			outcome: successfulOpenRungBrokerOutcome(),
			action:  OpenRungOtaActionTombstone,
			seq:     descriptor.seq,
			canary:  descriptor.canary,
		}
	}

	if err := os.MkdirAll(storeDir, 0o700); err != nil {
		return failedOpenRungOtaInstall(ctx, descriptor, openRungClassifiedError("storage"))
	}
	removeOpenRungOtaIncoming(storeDir)
	archive, err := o.download(ctx, descriptor)
	if err != nil {
		return failedOpenRungOtaInstall(ctx, descriptor, err)
	}
	incoming, err := os.MkdirTemp(storeDir, openRungOtaIncomingPrefix)
	if err != nil {
		return failedOpenRungOtaInstall(ctx, descriptor, openRungClassifiedError("storage"))
	}
	bundleSHA256, err := unpackOpenRungOtaArchive(archive, incoming)
	if err == nil && ctx.Err() != nil {
		err = ctx.Err()
	}
	if err != nil {
		_ = os.RemoveAll(incoming)
		return failedOpenRungOtaInstall(ctx, descriptor, err)
	}
	directory := filepath.Join(
		storeDir,
		fmt.Sprintf("%d-%s", descriptor.seq, descriptor.sha256[:16]),
	)
	err = os.RemoveAll(directory)
	if err == nil {
		err = os.Rename(incoming, directory)
	}
	if err != nil {
		_ = os.RemoveAll(incoming)
		return failedOpenRungOtaInstall(ctx, descriptor, openRungClassifiedError("storage"))
	}
	syncOpenRungOtaDirectory(storeDir)
	return &OpenRungOtaResult{
		outcome:       successfulOpenRungBrokerOutcome(),
		action:        OpenRungOtaActionInstall,
		seq:           descriptor.seq,
		canary:        descriptor.canary,
		archiveSHA256: descriptor.sha256,
		bundleSHA256:  bundleSHA256,
		directory:     directory,
		bundlePath:    filepath.Join(directory, openRungOtaBundleFileName),
	}
}

type openRungOtaDescriptor struct {
	platform  string
	build     string
	seq       int64
	tombstone bool
	sha256    string
	size      int64
	canary    bool
}

// selectOpenRungOtaDescriptor returns the applicable descriptor with the
// highest sequence number, or nil when the offer holds none for this install.
// An envelope that does not verify, or a verified descriptor that is
// malformed, never applies; it is an error only when nothing else does, so one
// bad entry cannot hide a good one and a good one cannot hide a bad list.
func selectOpenRungOtaDescriptor(
	offersJSON string,
	keys []ed25519.PublicKey,
	platform, build string,
	highestSeenSeq int64,
	canaryEnabled bool,
) (*openRungOtaDescriptor, error) {
	if len(offersJSON) > openRungOtaMaxOffersBytes || !utf8.ValidString(offersJSON) {
		return nil, openRungClassifiedError("validation")
	}
	var offers []json.RawMessage
	decoder := json.NewDecoder(strings.NewReader(offersJSON))
	if err := decoder.Decode(&offers); err != nil {
		return nil, openRungClassifiedError("validation")
	}
	var extra any
	if err := decoder.Decode(&extra); !errors.Is(err, io.EOF) {
		return nil, openRungClassifiedError("validation")
	}
	if len(offers) > openRungOtaMaxOffers {
		return nil, openRungClassifiedError("validation")
	}

	var selected *openRungOtaDescriptor
	rejected := false
	for _, offer := range offers {
		descriptor, err := verifyOpenRungOtaEnvelope(offer, keys)
		if err != nil {
			rejected = true
			continue
		}
		if descriptor == nil ||
			descriptor.platform != platform ||
			descriptor.build != build ||
			descriptor.seq <= highestSeenSeq ||
			(descriptor.canary && !canaryEnabled) {
			continue
		}
		if selected == nil || descriptor.seq > selected.seq {
			selected = descriptor
		}
	}
	if selected == nil && rejected {
		return nil, openRungClassifiedError("verification")
	}
	return selected, nil
}

// verifyOpenRungOtaEnvelope checks one `{schema, payload_b64, sig}` envelope:
// the same shape as the update manifest's, but the signature is mandatory and
// must come from a pinned OTA key. It returns nil without an error for a
// schema this build does not know.
func verifyOpenRungOtaEnvelope(
	raw json.RawMessage,
	keys []ed25519.PublicKey,
) (*openRungOtaDescriptor, error) {
	var envelope struct {
		Schema     *int64  `json:"schema"`
		PayloadB64 *string `json:"payload_b64"`
		Sig        *string `json:"sig"`
	}
	if err := json.Unmarshal(raw, &envelope); err != nil ||
		envelope.Schema == nil || envelope.PayloadB64 == nil || envelope.Sig == nil {
		return nil, openRungClassifiedError("verification")
	}
	if *envelope.Schema != 1 {
		return nil, nil
	}
	payload, err := base64.StdEncoding.Strict().DecodeString(*envelope.PayloadB64)
	if err != nil {
		return nil, openRungClassifiedError("verification")
	}
	fields := strings.Split(*envelope.Sig, ";")
	if len(fields) != 3 || fields[0] != "ed25519" {
		return nil, openRungClassifiedError("verification")
	}
	signature, err := base64.StdEncoding.Strict().DecodeString(fields[2])
	if err != nil || len(signature) != ed25519.SignatureSize {
		return nil, openRungClassifiedError("verification")
	}
	verified := false
	for _, key := range keys {
		if ed25519.Verify(key, payload, signature) {
			verified = true
			break
		}
	}
	if !verified {
		return nil, openRungClassifiedError("verification")
	}
	return parseOpenRungOtaDescriptor(payload)
}

func parseOpenRungOtaDescriptor(payload []byte) (*openRungOtaDescriptor, error) {
	var fields struct {
		Schema   *int64          `json:"schema"`
		Kind     *string         `json:"kind"`
		Platform *string         `json:"platform"`
		ForBuild *string         `json:"for_build"`
		Seq      *int64          `json:"seq"`
		SHA256   json.RawMessage `json:"sha256"`
		Size     *int64          `json:"size"`
		Canary   *bool           `json:"canary"`
	}
	invalid := openRungClassifiedError("verification")
	if err := json.Unmarshal(payload, &fields); err != nil || fields.Schema == nil {
		return nil, invalid
	}
	// The kind keeps a payload signed for some other purpose from ever being
	// read as a bundle descriptor.
	if fields.Kind == nil || *fields.Kind != openRungOtaDescriptorKind {
		return nil, invalid
	}
	if *fields.Schema != 1 {
		return nil, nil
	}
	if fields.Platform == nil || fields.ForBuild == nil || fields.Seq == nil ||
		len(fields.SHA256) == 0 {
		return nil, invalid
	}
	if *fields.ForBuild == "" || len(*fields.ForBuild) > openRungOtaMaxBuildLen ||
		*fields.Seq < 1 || *fields.Seq > openRungOtaMaxSeq {
		return nil, invalid
	}
	descriptor := &openRungOtaDescriptor{
		platform: *fields.Platform,
		build:    *fields.ForBuild,
		seq:      *fields.Seq,
		canary:   fields.Canary != nil && *fields.Canary,
	}
	if string(fields.SHA256) == "null" {
		if fields.Size != nil {
			return nil, invalid
		}
		descriptor.tombstone = true
		return descriptor, nil
	}
	var digest string
	if err := json.Unmarshal(fields.SHA256, &digest); err != nil ||
		!validOpenRungOtaSHA256(digest) {
		return nil, invalid
	}
	if fields.Size == nil || *fields.Size < 1 || *fields.Size > openRungOtaMaxArchiveBytes {
		return nil, invalid
	}
	descriptor.sha256 = digest
	descriptor.size = *fields.Size
	return descriptor, nil
}

func validOpenRungOtaSHA256(value string) bool {
	if len(value) != sha256.Size*2 {
		return false
	}
	for _, character := range value {
		if (character < '0' || character > '9') && (character < 'a' || character > 'f') {
			return false
		}
	}
	return true
}

// download walks the pinned fronts in order and returns the first body whose
// length and hash match the descriptor, so a wrong copy on one front loses to
// a right one on the next.
func (o *openRungOtaOperation) download(
	ctx context.Context,
	descriptor *openRungOtaDescriptor,
) ([]byte, error) {
	var lastErr error = openRungClassifiedError("validation")
	for _, base := range o.frontBaseURLs {
		archive, err := o.downloadFrom(ctx, base+openRungOtaBundlePath+descriptor.sha256, descriptor)
		if err == nil {
			return archive, nil
		}
		if ctx.Err() != nil {
			return nil, ctx.Err()
		}
		lastErr = err
	}
	return nil, lastErr
}

func (o *openRungOtaOperation) downloadFrom(
	ctx context.Context,
	sourceURL string,
	descriptor *openRungOtaDescriptor,
) ([]byte, error) {
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, sourceURL, nil)
	if err != nil {
		return nil, openRungClassifiedError("validation")
	}
	request.Header.Set("Accept", "application/octet-stream")
	// The archive is already compressed, and a front that re-encoded it would
	// be undone silently by the transport: ask for the stored bytes.
	request.Header.Set("Accept-Encoding", "identity")
	addOpenRungClientHeaders(request, o.state.options)

	response, err := o.client.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		_, _ = io.Copy(io.Discard, io.LimitReader(response.Body, 4096))
		return nil, &openRungManifestStatusError{statusCode: response.StatusCode}
	}
	if response.ContentLength >= 0 && response.ContentLength != descriptor.size {
		return nil, openRungClassifiedError("integrity")
	}
	archive, err := io.ReadAll(io.LimitReader(response.Body, descriptor.size+1))
	if err != nil {
		return nil, err
	}
	digest := sha256.Sum256(archive)
	if int64(len(archive)) != descriptor.size || hex.EncodeToString(digest[:]) != descriptor.sha256 {
		return nil, openRungClassifiedError("integrity")
	}
	return archive, nil
}

// unpackOpenRungOtaArchive writes a gzip-compressed tar into destination, an
// empty directory this package created, and returns the hash of the bytecode
// file. The archive's hash was signed, but the rules stay strict anyway:
// regular files and directories only, local slash-separated names, no file
// twice, bounded count and size.
func unpackOpenRungOtaArchive(archive []byte, destination string) (string, error) {
	invalid := openRungClassifiedError("archive")
	storage := openRungClassifiedError("storage")
	compressed, err := gzip.NewReader(bytes.NewReader(archive))
	if err != nil {
		return "", invalid
	}
	defer compressed.Close()
	bounded := &io.LimitedReader{R: compressed, N: openRungOtaMaxUnpackedBytes + 1}
	reader := tar.NewReader(bounded)

	bundleSHA256 := ""
	files := map[string]bool{}
	var unpacked int64
	for entries := 0; ; entries++ {
		header, err := reader.Next()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil || entries >= openRungOtaMaxEntries {
			return "", invalid
		}
		name, ok := localOpenRungOtaEntryName(header.Name)
		if !ok {
			return "", invalid
		}
		if name == "" {
			if header.Typeflag != tar.TypeDir {
				return "", invalid
			}
			continue
		}
		// A name at or below an earlier file's name is the archive's fault,
		// not the volume's.
		for prefix := name; prefix != "."; prefix = filepath.ToSlash(filepath.Dir(prefix)) {
			if files[prefix] {
				return "", invalid
			}
		}
		target := filepath.Join(destination, filepath.FromSlash(name))
		switch header.Typeflag {
		case tar.TypeDir:
			if err := os.MkdirAll(target, 0o700); err != nil {
				return "", storage
			}
		case tar.TypeReg:
			// Counted from the headers as well as from the stream: a sparse
			// entry writes more than it reads.
			if header.Size < 0 || header.Size > openRungOtaMaxUnpackedBytes-unpacked {
				return "", invalid
			}
			unpacked += header.Size
			if err := os.MkdirAll(filepath.Dir(target), 0o700); err != nil {
				return "", storage
			}
			digest, err := writeOpenRungOtaFile(target, reader, header.Size)
			if err != nil {
				return "", err
			}
			files[name] = true
			if name == openRungOtaBundleFileName {
				if header.Size == 0 {
					return "", invalid
				}
				bundleSHA256 = digest
			}
		default:
			return "", invalid
		}
		if bounded.N <= 0 {
			return "", invalid
		}
	}
	// The tar reader stops at the end marker. Reading on to the end of the
	// stream is what makes gzip check its trailing checksum and length.
	if _, err := io.Copy(io.Discard, bounded); err != nil || bounded.N <= 0 {
		return "", invalid
	}
	if bundleSHA256 == "" {
		return "", invalid
	}
	return bundleSHA256, nil
}

// localOpenRungOtaEntryName returns the entry's name as a clean relative
// slash path, "" for the archive root itself, and false for anything that
// could name a place outside the destination.
func localOpenRungOtaEntryName(name string) (string, bool) {
	if len(name) > openRungOtaMaxEntryNameLen || !utf8.ValidString(name) {
		return "", false
	}
	name = strings.TrimSuffix(strings.TrimPrefix(name, "./"), "/")
	if name == "" || name == "." {
		return "", true
	}
	for _, character := range name {
		if character < 0x20 || character == 0x7f || character == '\\' || character == ':' {
			return "", false
		}
	}
	for _, component := range strings.Split(name, "/") {
		if component == "" || component == "." || component == ".." {
			return "", false
		}
	}
	if !filepath.IsLocal(filepath.FromSlash(name)) {
		return "", false
	}
	return name, true
}

func writeOpenRungOtaFile(target string, source io.Reader, size int64) (string, error) {
	storage := openRungClassifiedError("storage")
	// O_EXCL refuses a second entry for the same file, including one that
	// differs only by case on a case-insensitive volume.
	file, err := os.OpenFile(target, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o600)
	if err != nil {
		if errors.Is(err, os.ErrExist) {
			return "", openRungClassifiedError("archive")
		}
		return "", storage
	}
	digest, copyErr := copyOpenRungOtaEntry(file, source, size)
	syncErr := file.Sync()
	closeErr := file.Close()
	if copyErr != nil {
		return "", copyErr
	}
	if syncErr != nil || closeErr != nil {
		return "", storage
	}
	return digest, nil
}

// copyOpenRungOtaEntry copies exactly size bytes and returns their hash. A
// failed or short read is the archive's fault; a failed write is the
// volume's, and the host may try that bundle again.
func copyOpenRungOtaEntry(destination io.Writer, source io.Reader, size int64) (string, error) {
	hash := sha256.New()
	target := &openRungOtaEntryWriter{destination: destination}
	written, err := io.Copy(io.MultiWriter(target, hash), io.LimitReader(source, size))
	if target.failed {
		return "", openRungClassifiedError("storage")
	}
	if err != nil || written != size {
		return "", openRungClassifiedError("archive")
	}
	return hex.EncodeToString(hash.Sum(nil)), nil
}

type openRungOtaEntryWriter struct {
	destination io.Writer
	failed      bool
}

func (w *openRungOtaEntryWriter) Write(data []byte) (int, error) {
	written, err := w.destination.Write(data)
	if err == nil && written < len(data) {
		err = io.ErrShortWrite
	}
	if err != nil {
		w.failed = true
	}
	return written, err
}

// removeOpenRungOtaIncoming clears what an interrupted offer left behind.
func removeOpenRungOtaIncoming(storeDir string) {
	entries, err := os.ReadDir(storeDir)
	if err != nil {
		return
	}
	for _, entry := range entries {
		if strings.HasPrefix(entry.Name(), openRungOtaIncomingPrefix) {
			_ = os.RemoveAll(filepath.Join(storeDir, entry.Name()))
		}
	}
}

func syncOpenRungOtaDirectory(directory string) {
	handle, err := os.Open(directory)
	if err != nil {
		return
	}
	_ = handle.Sync()
	_ = handle.Close()
}

// failedOpenRungOtaInstall is a failure after a descriptor was chosen. It
// carries the sequence number so a host can stop asking for an archive that
// can never unpack.
func failedOpenRungOtaInstall(
	ctx context.Context,
	descriptor *openRungOtaDescriptor,
	err error,
) *OpenRungOtaResult {
	result := failedOpenRungOtaResult(ctx, err)
	result.seq = descriptor.seq
	result.canary = descriptor.canary
	return result
}

func failedOpenRungOtaResult(ctx context.Context, err error) *OpenRungOtaResult {
	outcome := classifyOpenRungBrokerError(ctx, err)
	outcome.errorText = openRungOtaErrorText(outcome.errorKind, outcome.httpStatus)
	outcome.retryAfterMillis = 0
	return &OpenRungOtaResult{outcome: outcome}
}

func openRungOtaErrorText(kind string, status int32) string {
	switch kind {
	case "cancelled":
		return "Bundle offer cancelled"
	case "timeout":
		return "Bundle download timed out"
	case "rate_limited", "http_status":
		if status > 0 {
			return fmt.Sprintf("Bundle download failed with HTTP status %d", status)
		}
		return "Bundle download failed with an HTTP error"
	case "dns":
		return "Bundle download DNS lookup failed"
	case "tls":
		return "Bundle download TLS connection failed"
	case "network":
		return "Bundle download network request failed"
	case "clock_skew":
		return "Bundle download certificate is out of date by the device clock"
	case "verification":
		return "Bundle descriptor verification failed"
	case "integrity":
		return "Bundle archive does not match its descriptor"
	case "archive":
		return "Bundle archive is not acceptable"
	case "storage":
		return "Bundle could not be stored"
	case "validation":
		return "Bundle offer validation failed"
	default:
		return "Bundle offer failed"
	}
}
