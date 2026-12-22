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

/* the newest build on GitHub replaces this file; it takes over at the next start */
func updateApp(exe string) {
	if getUp().State == "checking" || getUp().State == "ready" {
		return
	}
	setUp("checking", "")
	note, changed, e := fetchUpdate(exe)
	switch {
	case e != nil:
		setUp("error", e.Error())
	case changed:
		setUp("ready", note)
	default:
		setUp("current", "")
	}
}
func fetchUpdate(exe string) (string, bool, error) {
	c := http.Client{Timeout: 5 * time.Minute}
	get := func(u string) (*http.Response, error) {
		q, e := http.NewRequest("GET", u, nil)
		if e != nil {
			return nil, e
		}
		q.Header.Set("User-Agent", "SkySlate")
		r, e := c.Do(q)
		if e != nil {
			return nil, errors.New("GitHub could not be reached")
		}
		if r.StatusCode != 200 {
			r.Body.Close()
			return nil, fmt.Errorf("GitHub answered with code %d", r.StatusCode)
		}
		return r, nil
	}
	r, e := get(releaseURL)
	if e != nil {
		if strings.Contains(e.Error(), "404") {
			e = errors.New("No version is on GitHub yet")
		}
		return "", false, e
	}
	defer r.Body.Close()
	var rel struct {
		Body   string
		Assets []struct {
			Name, Digest string
			Size         int64
			URL          string `json:"browser_download_url"`
		}
	}
	if e = json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&rel); e != nil {
		return "", false, errors.New("GitHub's answer could not be read")
	}
	for _, a := range rel.Assets {
		if a.Name != appFile {
			continue
		}
		want := strings.TrimPrefix(a.Digest, "sha256:")
		if len(want) != 64 || a.Size > 100<<20 {
			return "", false, errors.New("The new version could not be verified")
		}
		if want == fileSum(exe) {
			return "", false, nil
		}
		d, e := get(a.URL)
		if e != nil {
			return "", false, e
		}
		defer d.Body.Close()
		b, e := io.ReadAll(io.LimitReader(d.Body, 100<<20))
		if e != nil {
			return "", false, errors.New("The download was interrupted")
		}
		if s := sha256.Sum256(b); hex.EncodeToString(s[:]) != want {
			return "", false, errors.New("The new version could not be verified")
		}
		note := ""
		for _, l := range strings.Split(rel.Body, "\n") {
			if t, ok := strings.CutPrefix(strings.TrimSpace(l), "What's new: "); ok {
				note = t
			}
		}
		return note, true, swap(exe, b)
	}
	return "", false, errors.New("No app was found on the Releases page")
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
