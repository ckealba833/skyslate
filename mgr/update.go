package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

/* set by the GitHub build; a copy built by hand never updates itself */
var buildID = "dev"

const appFile = "SkySlate.exe"

var releaseURL = "https://api.github.com/repos/ckealba833/skyslate/releases/tags/latest"
var downloadURL = "https://github.com/ckealba833/skyslate/releases/download/latest/"

type Update struct {
	State string `json:"state"` // "", checking, current, ready, error
	Text  string `json:"text"`
}

var upMu sync.Mutex
var up Update

func setUp(s, t string) { upMu.Lock(); up = Update{s, t}; upMu.Unlock() }
func getUp() Update     { upMu.Lock(); defer upMu.Unlock(); return up }

func fileSum(p string) string {
	f, e := os.Open(p)
	if e != nil {
		return ""
	}
	defer f.Close()
	h := sha256.New()
	if _, e = io.Copy(h, f); e != nil {
		return ""
	}
	return hex.EncodeToString(h.Sum(nil))
}

/* one look at GitHub: which tablets there are, and whether this app itself is the newest */
func check(exe string, self bool) {
	if st := getUp().State; st == "checking" || st == "ready" {
		return
	}
	setUp("checking", "")
	var rel *release
	var e error
	if localTablets() == "" {
		rel, e = getRelease()
	}
	if e == nil {
		e = refreshIndex(rel)
	}
	if rel != nil && self && buildID != "dev" { // the app can still update when the tablet list is broken
		note, changed, e2 := fetchUpdate(rel, exe)
		if changed {
			setUp("ready", note)
			return
		}
		if e == nil {
			e = e2
		}
	}
	if e != nil {
		setUp("error", e.Error())
		return
	}
	setUp("current", "")
}

type release struct {
	Body   string
	Assets []struct {
		Name, Digest string
		Size         int64
		URL          string `json:"browser_download_url"`
	}
}

func fetch(u string) (io.ReadCloser, error) {
	c := http.Client{Timeout: 5 * time.Minute}
	q, e := http.NewRequest("GET", u, nil)
	if e != nil {
		return nil, e
	}
	q.Header.Set("User-Agent", "SkySlate")
	r, e := c.Do(q)
	if e != nil {
		return nil, errors.New("GitHub could not be reached. Check your internet connection")
	}
	if r.StatusCode != 200 {
		r.Body.Close()
		return nil, fmt.Errorf("GitHub answered with code %d", r.StatusCode)
	}
	return r.Body, nil
}
func download(u string, most int64) ([]byte, error) {
	r, e := fetch(u)
	if e != nil {
		return nil, e
	}
	defer r.Close()
	b, e := io.ReadAll(io.LimitReader(r, most))
	if e != nil {
		return nil, errors.New("The download was interrupted")
	}
	return b, nil
}
func getRelease() (*release, error) {
	r, e := fetch(releaseURL)
	if e != nil {
		if strings.Contains(e.Error(), "404") {
			e = errors.New("No version is on GitHub yet")
		}
		return nil, e
	}
	defer r.Close()
	rel := release{}
	if e = json.NewDecoder(io.LimitReader(r, 1<<20)).Decode(&rel); e != nil {
		return nil, errors.New("GitHub's answer could not be read")
	}
	return &rel, nil
}

/* one file of the release, checked against GitHub's own sum */
func (rel *release) asset(name string, most int64) ([]byte, error) {
	for _, a := range rel.Assets {
		if a.Name != name {
			continue
		}
		want := strings.TrimPrefix(a.Digest, "sha256:")
		if len(want) != 64 || a.Size > most {
			break
		}
		b, e := download(a.URL, most)
		if e != nil {
			return nil, e
		}
		if sum(b) != want {
			break
		}
		return b, nil
	}
	return nil, errors.New("The new version could not be verified. Try again in a minute")
}

/* the newest build of this app replaces this file; it takes over at the next start */
func fetchUpdate(rel *release, exe string) (string, bool, error) {
	for _, a := range rel.Assets {
		if a.Name == appFile && strings.TrimPrefix(a.Digest, "sha256:") == fileSum(exe) {
			return "", false, nil
		}
	}
	b, e := rel.asset(appFile, 100<<20)
	if e != nil {
		return "", false, e
	}
	note := ""
	for _, l := range strings.Split(rel.Body, "\n") {
		if t, ok := strings.CutPrefix(strings.TrimSpace(l), "What's new: "); ok {
			note = t
		}
	}
	return note, true, swap(exe, b)
}

/* Windows lets a running program be renamed, but not overwritten */
func swap(exe string, b []byte) error {
	neu, old := exe+".new", exe+".old"
	no := errors.New("SkySlate cannot update itself in this folder. Move SkySlate.exe to your Documents folder")
	if os.WriteFile(neu, b, 0o755) != nil {
		return no
	}
	_ = os.Remove(old)
	if os.Rename(exe, old) != nil {
		_ = os.Remove(neu)
		return no
	}
	if os.Rename(neu, exe) != nil {
		_ = os.Rename(old, exe)
		return no
	}
	return nil
}
func exePath() string {
	p, e := os.Executable()
	if e != nil {
		return ""
	}
	if q, e := filepath.EvalSymlinks(p); e == nil {
		p = q
	}
	return p
}
func cleanOld(exe string) {
	for i := 0; i < 5; i++ {
		if e := os.Remove(exe + ".old"); e == nil || os.IsNotExist(e) {
			return
		}
		time.Sleep(time.Second)
	}
}
func restart(exe string) error {
	if e := exec.Command(exe).Start(); e != nil {
		return errors.New("Close SkySlate and open it again to finish the update")
	}
	time.AfterFunc(time.Second, func() { os.Exit(0) })
	return nil
}
