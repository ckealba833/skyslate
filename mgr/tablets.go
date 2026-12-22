package main

/* The tablets are not inside this app. Each one is its own download on GitHub, with its own version.
   A small index says which versions there are. Downloads are kept, so Reinstall also works offline. */

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
)

type News struct {
	V     string   `json:"v"`
	Items []string `json:"items"`
}
type Tablet struct {
	Version string `json:"version"`
	News    []News `json:"news"`
	App     string `json:"app"` // the oldest version of this app that can install it
	File    string `json:"file"`
	Size    int64  `json:"size"`
	SHA     string `json:"sha256"`
}
type Index struct {
	Tablets map[string]Tablet `json:"tablets"`
}

const indexFile = "tablets.json"
const maxTablet = 60 << 20

var ixMu sync.Mutex
var ix *Index

func tabletDir() string { return filepath.Join(dataDir(), "Tablets") }

/* the newest index this PC has seen */
func index() Index {
	ixMu.Lock()
	defer ixMu.Unlock()
	if ix == nil {
		ix = &Index{}
		if b, e := os.ReadFile(filepath.Join(tabletDir(), "index.json")); e == nil {
			_ = json.Unmarshal(b, ix)
		}
	}
	return *ix
}
func tablet(fam string) Tablet { return index().Tablets[fam] }
func setIndex(b []byte) error {
	n := Index{}
	if json.Unmarshal(b, &n) != nil || len(n.Tablets) == 0 {
		return errors.New("The list of tablets could not be read")
	}
	for f, t := range n.Tablets {
		if len(t.SHA) != 64 || t.Size < 1 || t.Size > maxTablet || t.File != zipName(f, t.Version) {
			return errors.New("The list of tablets could not be verified")
		}
	}
	_ = os.MkdirAll(tabletDir(), 0o755)
	_ = os.WriteFile(filepath.Join(tabletDir(), "index.json"), b, 0o644)
	ixMu.Lock()
	ix = &n
	ixMu.Unlock()
	return nil
}

/* for working on SkySlate: tablets from a folder instead of GitHub */
func localTablets() string { return os.Getenv("SKYSLATE_TABLETS") }

func refreshIndex(rel *release) error {
	if d := localTablets(); d != "" {
		b, e := os.ReadFile(filepath.Join(d, indexFile))
		if e != nil {
			return e
		}
		return setIndex(b)
	}
	b, e := rel.asset(indexFile, 1<<20)
	if e != nil {
		return e
	}
	return setIndex(b)
}

func zipName(fam, v string) string { return "SkySlate-" + strings.ToUpper(fam) + "-" + v + ".zip" }

/* -1, 0 or 1 */
func compare(a, b string) int {
	x, y := strings.Split(a, "."), strings.Split(b, ".")
	for i := 0; i < max(len(x), len(y)); i++ {
		p, q := 0, 0
		if i < len(x) {
			p, _ = strconv.Atoi(x[i])
		}
		if i < len(y) {
			q, _ = strconv.Atoi(y[i])
		}
		if p != q {
			if p < q {
				return -1
			}
			return 1
		}
	}
	return 0
}

/* a kept download, checked against the sum written beside it */
func keptZip(fam, v string) []byte {
	p := filepath.Join(tabletDir(), zipName(fam, v))
	s, e := os.ReadFile(p + ".sha256")
	if e != nil {
		return nil
	}
	b, e := os.ReadFile(p)
	if e != nil || sum(b) != strings.TrimSpace(string(s)) {
		return nil
	}
	return b
}
func kept(fam, v string) bool {
	return v != "" && isFile(filepath.Join(tabletDir(), zipName(fam, v))) && isFile(filepath.Join(tabletDir(), zipName(fam, v)+".sha256"))
}
func sum(b []byte) string { h := sha256.Sum256(b); return hex.EncodeToString(h[:]) }

var plMu sync.Mutex
var plKey string
var plFiles map[string][]byte

/* the files of one version of a tablet, downloaded only if this PC does not have them */
func payload(fam, v string) (map[string][]byte, error) {
	plMu.Lock()
	defer plMu.Unlock()
	if plKey == fam+v && plFiles != nil {
		return plFiles, nil
	}
	b := keptZip(fam, v)
	if b == nil {
		t := tablet(fam)
		if t.Version == "" {
			return nil, errors.New("Connect to the internet and try again. SkySlate downloads the tablet the first time")
		}
		if t.Version != v {
			return nil, fmt.Errorf("Version %s of the %s tablet is no longer available. Update it instead", v, label(fam))
		}
		var e error
		if d := localTablets(); d != "" {
			b, e = os.ReadFile(filepath.Join(d, t.File))
		} else {
			b, e = download(downloadURL+t.File, maxTablet)
		}
		if e != nil {
			return nil, fmt.Errorf("The %s tablet could not be downloaded. %w", label(fam), e)
		}
		if sum(b) != t.SHA {
			return nil, errors.New("The download could not be verified. Wait a minute, then try again")
		}
		_ = os.MkdirAll(tabletDir(), 0o755)
		p := filepath.Join(tabletDir(), t.File)
		if os.WriteFile(p, b, 0o644) == nil {
			_ = os.WriteFile(p+".sha256", []byte(t.SHA), 0o644)
		}
	}
	z, e := zip.NewReader(bytes.NewReader(b), int64(len(b)))
	if e != nil {
		return nil, errors.New("The downloaded tablet could not be opened")
	}
	o, total := map[string][]byte{}, int64(0)
	for _, f := range z.File {
		if strings.HasSuffix(f.Name, "/") {
			continue
		}
		if !filepath.IsLocal(filepath.FromSlash(f.Name)) || strings.ContainsAny(f.Name, `\:`) {
			return nil, errors.New("The downloaded tablet could not be verified")
		}
		r, e := f.Open()
		if e != nil {
			return nil, e
		}
		x, e := io.ReadAll(io.LimitReader(r, maxTablet))
		_ = r.Close()
		if total += int64(len(x)); e != nil || total > 3*maxTablet {
			return nil, errors.New("The downloaded tablet could not be opened")
		}
		o[f.Name] = x
	}
	plKey, plFiles = fam+v, o
	return o, nil
}

func forgetPayload() {
	plMu.Lock()
	plKey, plFiles = "", nil
	plMu.Unlock()
}

/* keep only the version in use and the newest one */
func prune(fam, use string) {
	es, _ := os.ReadDir(tabletDir())
	for _, e := range es {
		n := strings.TrimSuffix(e.Name(), ".sha256")
		if strings.HasPrefix(n, "SkySlate-"+strings.ToUpper(fam)+"-") && n != zipName(fam, use) && n != zipName(fam, tablet(fam).Version) {
			_ = os.Remove(filepath.Join(tabletDir(), e.Name()))
		}
	}
}
