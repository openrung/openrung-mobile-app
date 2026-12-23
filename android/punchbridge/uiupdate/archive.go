// SPDX-License-Identifier: GPL-3.0-or-later

package uiupdate

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strings"
	"time"
)

const maxSize = 16 << 20

// download fetches one archive, through proxy when the host supplies one.
func download(ctx context.Context, proxy func(*http.Request) (*url.URL, error), platform string, revision int64) ([]byte, error) {
	// Only immutable release assets. No URLs or paths supplied by JavaScript.
	url := fmt.Sprintf("https://github.com/openrung/openrung-mobile-app/releases/download/ui-%d/%s.zip", revision, platform)
	transport := &http.Transport{Proxy: proxy}
	defer transport.CloseIdleConnections()
	client := http.Client{Transport: transport, Timeout: 90 * time.Second, CheckRedirect: func(req *http.Request, via []*http.Request) error {
		// GitHub serves release assets from a host under this domain and has
		// renamed it before. The archive is checked against its signed digest.
		if len(via) > 3 || req.URL.Scheme != "https" || !strings.HasSuffix(req.URL.Hostname(), ".githubusercontent.com") {
			return http.ErrUseLastResponse
		}
		return nil
	}}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	res, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("UI download HTTP %d", res.StatusCode)
	}
	return readLimited(res.Body, maxSize)
}

func readLimited(r io.Reader, limit int64) ([]byte, error) {
	b, err := io.ReadAll(io.LimitReader(r, limit+1))
	if int64(len(b)) > limit {
		return nil, errors.New("UI size limit exceeded")
	}
	return b, err
}

// Keep desktop assets in verified memory, even when Wails runs elevated.
// Mobile needs an actual file and sibling assets for React Native.
func archive(b []byte, digest, entry string) (*zip.Reader, error) {
	sum := sha256.Sum256(b)
	if hex.EncodeToString(sum[:]) != digest {
		return nil, errors.New("UI digest mismatch")
	}
	z, err := zip.NewReader(bytes.NewReader(b), int64(len(b)))
	if err != nil {
		return nil, err
	}
	if len(z.File) > 1024 {
		return nil, errors.New("too many UI assets")
	}
	remaining := uint64(64 << 20)
	seen := make(map[string]bool, len(z.File))
	for _, f := range z.File {
		if seen[f.Name] || f.Name == "." || !fs.ValidPath(f.Name) || strings.ContainsAny(f.Name, "\\:") || !f.Mode().IsRegular() || f.UncompressedSize64 > remaining {
			return nil, errors.New("invalid UI asset")
		}
		seen[f.Name] = true
		remaining -= f.UncompressedSize64
	}
	if info, err := fs.Stat(z, entry); err != nil || info.IsDir() || info.Size() == 0 {
		return nil, errors.New("missing UI entry point")
	}
	return z, nil
}

func extract(z *zip.Reader, dir string) error {
	// Always materialize a fresh tree from the reverified archive.
	if err := os.RemoveAll(dir); err != nil {
		return err
	}
	for _, f := range z.File {
		path := filepath.Join(dir, filepath.FromSlash(f.Name))
		if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
			return err
		}
		src, err := f.Open()
		if err != nil {
			return err
		}
		data, err := readLimited(src, int64(f.UncompressedSize64))
		src.Close()
		if err != nil {
			return err
		}
		if err = os.WriteFile(path, data, 0600); err != nil {
			return err
		}
	}
	return nil
}
