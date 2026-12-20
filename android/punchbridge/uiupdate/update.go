// SPDX-License-Identifier: GPL-3.0-or-later

package uiupdate

import (
	"encoding/json"
	"io/fs"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strconv"
	"sync"
)

type state struct {
	Highest         int64
	Pending, Stable string // original signed envelopes, verified again on launch
}

type Updater struct {
	// Proxy, when set before the first Stage, chooses the proxy for an archive download
	// (see http.Transport.Proxy). A host whose own traffic does not already use the tunnel
	// sets it; the download is direct otherwise.
	Proxy func(*http.Request) (*url.URL, error)

	dir, platform, build, entry string
	manifestPins, releasePins   []string
	fetch                       func(string, int64) ([]byte, error)
	staging, mu                 sync.Mutex
	state                       state
	trial                       string
}

// New scopes both the cache and the rollback floor to one native build.
func New(base, platform, build string) *Updater {
	entry := "bundle.hbc"
	if platform == "desktop" {
		entry = "index.html"
	}
	u := &Updater{
		dir:      filepath.Join(base, "ui", platform, build),
		platform: platform, build: build, entry: entry,
		manifestPins: manifestKeys, releasePins: releaseKeys,
	}
	u.fetch = func(platform string, revision int64) ([]byte, error) {
		return download(u.Proxy, platform, revision)
	}
	return u
}

func (u *Updater) read(name string, limit int64) ([]byte, error) {
	f, err := os.Open(filepath.Join(u.dir, name))
	if err != nil {
		return nil, err
	}
	defer f.Close()
	return readLimited(f, limit)
}

func (u *Updater) write(name string, b []byte) error {
	if err := os.MkdirAll(u.dir, 0700); err != nil {
		return err
	}
	f, err := os.CreateTemp(u.dir, ".stage-")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	_, err = f.Write(b)
	closeErr := f.Close()
	if err != nil {
		return err
	}
	if closeErr != nil {
		return closeErr
	}
	return os.Rename(f.Name(), filepath.Join(u.dir, name))
}

func (u *Updater) save(next state) error {
	b, err := json.Marshal(next)
	if err != nil {
		return err
	}
	if err := u.write("state.json", b); err != nil {
		return err
	}
	u.state = next
	return nil
}

func name(revision int64) string { return strconv.FormatInt(revision, 10) + ".zip" }

// Launch runs once before starting the UI. Consume pending before trying it.
// A crash leaves stable intact and Highest prevents retrying a broken release.
// A nil filesystem or empty path means use the embedded UI.
func (u *Updater) Launch() (fs.FS, string) {
	if u == nil || len(u.releasePins) == 0 {
		return nil, ""
	}
	u.prune()
	b, err := u.read("state.json", 1<<20)
	var next state
	if err != nil || json.Unmarshal(b, &next) != nil {
		return nil, ""
	}
	u.state = next
	pending := next.Pending
	next.Pending = ""
	if pending != "" && u.save(next) == nil {
		if assets, path := u.load(pending); assets != nil {
			u.trial = pending
			return assets, path
		}
	}
	return u.load(next.Stable)
}

// prune drops what other native builds staged: an update only fits the build
// it was made for, and that build is gone once this one has replaced it.
func (u *Updater) prune() {
	builds := filepath.Dir(u.dir)
	entries, _ := os.ReadDir(builds)
	for _, entry := range entries {
		if entry.Name() != filepath.Base(u.dir) {
			os.RemoveAll(filepath.Join(builds, entry.Name()))
		}
	}
}

func (u *Updater) load(raw string) (fs.FS, string) {
	revision, digest, err := u.offer(raw)
	if err != nil || revision == 0 {
		return nil, ""
	}
	b, err := u.read(name(revision), maxSize)
	if err != nil {
		return nil, ""
	}
	z, err := archive(b, digest, u.entry)
	if err != nil {
		return nil, ""
	}
	if u.platform == "desktop" {
		return z, ""
	}
	dir := filepath.Join(u.dir, "active")
	if extract(z, dir) != nil {
		return nil, ""
	}
	return z, filepath.Join(dir, u.entry)
}

// MarkHealthy commits only the trial launched by this process.
func (u *Updater) MarkHealthy() {
	if u == nil {
		return
	}
	u.mu.Lock()
	defer u.mu.Unlock()
	if u.trial == "" {
		return
	}
	next := u.state
	old, _, _ := u.offer(next.Stable)
	next.Stable = u.trial
	if u.save(next) == nil {
		u.trial = ""
		if old > 0 {
			os.Remove(filepath.Join(u.dir, name(old)))
		}
	}
}

// Stage runs off the UI thread after a successful manifest check.
func (u *Updater) Stage(raw string) error {
	if u == nil || len(u.releasePins) == 0 || len(raw) > 128<<10 {
		return nil
	}
	revision, digest, err := u.offer(raw)
	if err != nil || revision == 0 {
		return err
	}
	// A slow download must never delay acknowledgement of the running bundle.
	if !u.staging.TryLock() {
		return nil
	}
	defer u.staging.Unlock()
	u.mu.Lock()
	highest := u.state.Highest
	u.mu.Unlock()
	if revision <= highest {
		return nil
	}
	b, err := u.fetch(u.platform, revision)
	if err != nil {
		return err
	}
	if _, err = archive(b, digest, u.entry); err != nil {
		return err
	}
	if err = u.write(name(revision), b); err != nil {
		return err
	}
	u.mu.Lock()
	defer u.mu.Unlock()
	next := u.state
	next.Highest = revision
	next.Pending = raw
	if err = u.save(next); err != nil {
		return err
	}
	// Reclaim a superseded pending or failed trial without removing a live one.
	stable, _, _ := u.offer(next.Stable)
	trial, _, _ := u.offer(u.trial)
	if highest > 0 && highest != stable && highest != trial {
		os.Remove(filepath.Join(u.dir, name(highest)))
	}
	return nil
}
