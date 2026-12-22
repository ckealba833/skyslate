package main

/* Backups go in a folder beside SkySlate.exe. A tablet cannot write files, so it hands its logbook, notes and
   settings to this app over the PC's own network address whenever both are running. The app keeps older copies. */

import (
	"bytes"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"sort"
	"strings"
	"sync"
	"time"
)

var backupPorts = []int{47831, 47832}

const keepOlder = 10

type Backup struct {
	App     string                     `json:"app"`
	Family  string                     `json:"family"`
	At      time.Time                  `json:"at"`
	Flights int                        `json:"flights"`
	Data    map[string]json.RawMessage `json:"data"`
}
type backupOut struct {
	File    string `json:"file"`
	Family  string `json:"family"`
	Label   string `json:"label"`
	At      int64  `json:"at"`
	Flights int    `json:"flights"`
	Older   bool   `json:"older"`
}

func backupDir() string {
	if d := os.Getenv("SKYSLATE_BACKUP"); d != "" {
		return d
	}
	return filepath.Join(filepath.Dir(exePath()), "SkySlate backup")
}

/* only tablets this app installed know the key */
func backupKey() string {
	s := loadSettings()
	if len(s.Key) == 32 {
		return s.Key
	}
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	s.Key = hex.EncodeToString(b)
	_ = saveSettings(s)
	return s.Key
}

var bkMu sync.Mutex

func writeWhole(p string, b []byte) error {
	if e := os.WriteFile(p+".new", b, 0o644); e != nil {
		return e
	}
	return os.Rename(p+".new", p)
}
func readBackup(p string) *Backup {
	b, e := os.ReadFile(p)
	x := Backup{}
	if e != nil || json.Unmarshal(b, &x) != nil || x.App != "SkySlate" || !slices.Contains(families, x.Family) || len(x.Data) == 0 {
		return nil
	}
	return &x
}
func saveBackup(x Backup) error {
	bkMu.Lock()
	defer bkMu.Unlock()
	d := backupDir()
	old := filepath.Join(d, "Older copies")
	if e := os.MkdirAll(old, 0o755); e != nil {
		return fmt.Errorf("SkySlate cannot write to %s", filepath.Dir(d))
	}
	p := filepath.Join(d, label(x.Family)+" tablet.json")
	/* yesterday's copy, or one with more flights in it, is set aside first */
	if was := readBackup(p); was != nil && (was.At.Local().Format("2006-01-02") != x.At.Local().Format("2006-01-02") || x.Flights < was.Flights) {
		_ = os.Rename(p, filepath.Join(old, label(x.Family)+" tablet "+was.At.Local().Format("2006-01-02 15.04.05")+".json"))
		var l []string
		es, _ := os.ReadDir(old)
		for _, e := range es {
			if strings.HasPrefix(e.Name(), label(x.Family)+" tablet ") {
				l = append(l, e.Name())
			}
		}
		sort.Strings(l)
		for len(l) > keepOlder {
			_ = os.Remove(filepath.Join(old, l[0]))
			l = l[1:]
		}
	}
	b, _ := json.MarshalIndent(x, "", " ")
	return writeWhole(p, b)
}
func backups() []backupOut {
	o := []backupOut{}
	for _, s := range []string{"", "Older copies"} {
		es, _ := os.ReadDir(filepath.Join(backupDir(), s))
		for _, e := range es {
			if !strings.HasSuffix(e.Name(), ".json") {
				continue
			}
			if x := readBackup(filepath.Join(backupDir(), s, e.Name())); x != nil {
				o = append(o, backupOut{filepath.ToSlash(filepath.Join(s, e.Name())), x.Family, label(x.Family), x.At.Unix(), x.Flights, s != ""})
			}
		}
	}
	sort.SliceStable(o, func(i, j int) bool { return o[i].At > o[j].At })
	return o
}

/* this app's own part: livery codes and checklists */
func backupApp() error {
	bkMu.Lock()
	defer bkMu.Unlock()
	d := filepath.Join(backupDir(), "Checklists")
	if e := os.MkdirAll(d, 0o755); e != nil {
		return fmt.Errorf("SkySlate cannot write to %s", filepath.Dir(backupDir()))
	}
	if b, e := os.ReadFile(filepath.Join(dataDir(), "settings.json")); e == nil && len(loadSettings().Liveries) > 0 {
		if e = writeWhole(filepath.Join(backupDir(), "App settings.json"), b); e != nil {
			return e
		}
	}
	es, _ := os.ReadDir(listDir())
	for _, e := range es {
		if b, er := os.ReadFile(filepath.Join(listDir(), e.Name())); er == nil && strings.EqualFold(filepath.Ext(e.Name()), ".txt") {
			_ = writeWhole(filepath.Join(d, e.Name()), b)
		}
	}
	return nil
}
func restoreApp() error {
	var old Settings
	b, e := os.ReadFile(filepath.Join(backupDir(), "App settings.json"))
	if e == nil && json.Unmarshal(b, &old) == nil {
		s := loadSettings()
		for k, v := range old.Liveries {
			if v == "" || airRe.MatchString(v) {
				s.Liveries[k] = v
			}
		}
		if e := saveSettings(s); e != nil {
			return e
		}
	}
	es, _ := os.ReadDir(filepath.Join(backupDir(), "Checklists"))
	for _, x := range es {
		to := filepath.Join(listDir(), x.Name())
		if b, er := os.ReadFile(filepath.Join(backupDir(), "Checklists", x.Name())); er == nil && !exists(to) {
			_ = os.WriteFile(to, b, 0o644)
		}
	}
	return nil
}

/* what a tablet is told: where to send its backup, and a backup to put back */
func restoreFile(fam string) string { return filepath.Join(dataDir(), "Restore "+label(fam)+".json") }
func link(fam string) map[string]any {
	m := map[string]any{"ports": backupPorts, "key": backupKey(), "family": fam}
	if x := readBackup(restoreFile(fam)); x != nil && x.Family == fam {
		m["restore"] = map[string]any{"id": x.At.UTC().Format(time.RFC3339Nano), "data": x.Data}
	}
	return m
}
func linkStamp(fam string) string {
	b, _ := os.ReadFile(restoreFile(fam))
	return backupKey() + hash(b)
}
func restore(file string) (string, error) {
	if !slices.ContainsFunc(backups(), func(b backupOut) bool { return b.File == file }) {
		return "", errors.New("That backup is no longer there")
	}
	x := readBackup(filepath.Join(backupDir(), filepath.FromSlash(file)))
	if x == nil {
		return "", errors.New("That backup could not be read")
	}
	cur, _ := locate(x.Family)
	if cur == "" {
		return "", fmt.Errorf("Install SkySlate on the %s first, then restore its backup", label(x.Family))
	}
	/* the id is new each time, so the same backup can be put back twice */
	x.At = time.Now()
	b, _ := json.Marshal(x)
	was, e0 := os.ReadFile(restoreFile(x.Family))
	if e := writeWhole(restoreFile(x.Family), b); e != nil {
		return "", e
	}
	if _, e := install(x.Family, false); e != nil {
		if e0 == nil {
			_ = os.WriteFile(restoreFile(x.Family), was, 0o644)
		} else {
			_ = os.Remove(restoreFile(x.Family))
		}
		return "", e
	}
	return label(x.Family), nil
}

var keyRe = regexp.MustCompile(`^[A-Za-z0-9_-]{1,60}$`)

func backupHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Cache-Control", "no-store")
	h, _, _ := net.SplitHostPort(r.Host)
	if r.Method != "POST" || r.URL.Path != "/backup" || h != "127.0.0.1" {
		http.Error(w, "no", 403)
		return
	}
	var q struct {
		Key     string                     `json:"key"`
		Family  string                     `json:"family"`
		Flights int                        `json:"flights"`
		Data    map[string]json.RawMessage `json:"data"`
	}
	b, e := io.ReadAll(io.LimitReader(r.Body, 8<<20))
	if e != nil || json.NewDecoder(bytes.NewReader(b)).Decode(&q) != nil || subtle.ConstantTimeCompare([]byte(q.Key), []byte(backupKey())) != 1 ||
		!slices.Contains(families, q.Family) || len(q.Data) == 0 || len(q.Data) > 200 || q.Flights < 0 {
		http.Error(w, "no", 403)
		return
	}
	for k := range q.Data {
		if !keyRe.MatchString(k) {
			http.Error(w, "no", 403)
			return
		}
	}
	if e = saveBackup(Backup{"SkySlate", q.Family, time.Now(), q.Flights, q.Data}); e != nil {
		http.Error(w, "not saved", 500)
		return
	}
	_, _ = io.WriteString(w, `{"ok":true}`)
}
func listenBackup() {
	for _, p := range backupPorts {
		l, e := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", p))
		if e == nil {
			s := http.Server{Handler: http.HandlerFunc(backupHandler), ReadTimeout: 30 * time.Second}
			_ = s.Serve(l)
			return
		}
	}
}
