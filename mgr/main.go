package main

import (
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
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
	"strings"
	"sync"
	"time"
)

var mu sync.Mutex
var lastSeen = time.Now()

func main() {
	if e := setup(); e != nil {
		alert("SkySlate could not create its folder in Documents.\n\n" + e.Error())
		return
	}
	exe := exePath()
	go cleanOld(exe)
	if buildID != "dev" && !loadSettings().NoUpdate {
		go updateApp(exe)
	}
	l, e := net.Listen("tcp", "127.0.0.1:0")
	if e != nil {
		alert("SkySlate could not start.\n\n" + e.Error())
		return
	}
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	tok := hex.EncodeToString(b)
	host := l.Addr().String()
	go func() {
		for range time.Tick(5 * time.Second) {
			mu.Lock()
			idle := time.Since(lastSeen)
			mu.Unlock()
			if idle > 3*time.Minute {
				os.Exit(0)
			}
		}
	}()
	url := "http://" + host + "/?t=" + tok
	if os.Getenv("SKYSLATE_PRINT") != "" {
		fmt.Println(url)
	} else {
		openApp(url)
	}
	_ = http.Serve(l, handler(tok, host))
}

func handler(tok, host string) http.Handler {
	good := func(s string) bool { return subtle.ConstantTimeCompare([]byte(s), []byte(tok)) == 1 }
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		if r.Host != host {
			http.Error(w, "no", 403)
			return
		}
		mu.Lock()
		lastSeen = time.Now()
		mu.Unlock()
		if r.URL.Path == "/" && good(r.URL.Query().Get("t")) {
			h, _ := assets.ReadFile("ui.html")
			f, _ := assets.ReadFile("assets/font.css")
			ic, _ := assets.ReadFile("assets/icons.json")
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src 'self' data: blob:; font-src data:; connect-src 'self'; frame-ancestors 'none'")
			io.WriteString(w, strings.NewReplacer("/*FONT*/", string(f), "/*ICONS*/{}", string(ic), "__VERSION__", version).Replace(string(h)))
			return
		}
		if r.URL.Path == "/pic" && good(r.URL.Query().Get("t")) {
			ws, _ := walls()
			for _, x := range ws {
				if key(x) == r.URL.Query().Get("k") {
					http.ServeFile(w, r, x.src)
					return
				}
			}
			http.NotFound(w, r)
			return
		}
		if r.Method != "POST" || !strings.HasPrefix(r.URL.Path, "/api/") || !good(r.Header.Get("X-SkySlate")) {
			http.Error(w, "no", 403)
			return
		}
		mu.Lock()
		defer mu.Unlock()
		var q map[string]string
		r.Body = http.MaxBytesReader(w, r.Body, 90<<20)
		if e := json.NewDecoder(r.Body).Decode(&q); e != nil {
			reply(w, nil, errors.New("That file is too large. Pictures can be up to 60 MB"))
			return
		}
		v, e := api(strings.TrimPrefix(r.URL.Path, "/api/"), q)
		reply(w, v, e)
	})
}
func reply(w http.ResponseWriter, v any, e error) {
	w.Header().Set("Content-Type", "application/json")
	o := map[string]any{"ok": e == nil, "data": v}
	if e != nil {
		o["error"] = e.Error()
	}
	_ = json.NewEncoder(w).Encode(o)
}
func key(w Wall) string {
	k := "c:"
	if w.Airline != "" {
		k = "a:"
	}
	return k + filepath.Base(w.src)
}

type wallOut struct {
	Key  string `json:"key"`
	Name string `json:"name"`
	Air  bool   `json:"air"`
}

func state() map[string]any {
	ws, bad := walls()
	wo := []wallOut{}
	for _, x := range ws {
		wo = append(wo, wallOut{key(x), x.Name, x.Airline != ""})
	}
	cl := []string{}
	for _, c := range checklists() {
		cl = append(cl, c.Name)
	}
	s := map[string]any{"packages": packages(), "running": simRunning(), "walls": wo, "bad": bad, "checklists": cl, "data": dataDir(), "version": version, "build": buildID, "update": getUp(), "auto": !loadSettings().NoUpdate}
	if packages() != "" {
		s["families"] = []Family{family("777"), family("737")}
	}
	return s
}

var safeName = regexp.MustCompile(`[<>:"/\\|?*\x00-\x1f]`)

func cleanName(n string) (string, error) {
	n = strings.Trim(safeName.ReplaceAllString(filepath.Base(strings.ReplaceAll(n, "\\", "/")), "_"), " .")
	if n == "" || len(n) > 120 {
		return "", errors.New("That file name cannot be used")
	}
	return n, nil
}

func api(a string, q map[string]string) (any, error) {
	needClosed := func() error {
		if simRunning() {
			return errors.New("MSFS is running. Close it first, then try again")
		}
		return nil
	}
	fam := q["family"]
	if fam != "" && fam != "737" && fam != "777" {
		return nil, errors.New("Unknown aircraft")
	}
	switch a {
	case "state":
		return state(), nil
	case "ping":
		return nil, nil
	case "update":
		return getUp(), nil
	case "check":
		if buildID == "dev" {
			return nil, errors.New("This copy was not built by GitHub, so it does not update itself")
		}
		go updateApp(exePath())
		return nil, nil
	case "auto":
		s := loadSettings()
		s.NoUpdate = q["on"] != "1"
		return nil, saveSettings(s)
	case "restart":
		return nil, restart(exePath())
	case "path":
		livCache = nil
		return nil, setPackages(q["path"])
	case "install":
		if e := needClosed(); e != nil {
			return nil, e
		}
		livCache = nil
		return install(fam)
	case "uninstall":
		if e := needClosed(); e != nil {
			return nil, e
		}
		return nil, uninstall(fam)
	case "apply":
		if e := needClosed(); e != nil {
			return nil, e
		}
		livCache = nil
		var notes []string
		n := 0
		for _, f := range []string{"777", "737"} {
			if readMarker(f) != nil {
				x, e := install(f)
				if e != nil {
					return nil, fmt.Errorf("PMDG %s: %w", f, e)
				}
				n++
				if n == 1 {
					notes = x
				}
			}
		}
		if n == 0 {
			return nil, errors.New("Install SkySlate on an aircraft first")
		}
		return notes, nil
	case "liveries":
		if packages() == "" {
			return []Livery{}, nil
		}
		return liveryList(), nil
	case "livery":
		c := strings.ToUpper(strings.TrimSpace(q["code"]))
		if c != "" && !airRe.MatchString(c) {
			return nil, errors.New("Use the three letter ICAO code, like PAL")
		}
		s := loadSettings()
		s.Liveries[strings.ToLower(q["name"])] = c
		return nil, saveSettings(s)
	case "addwall", "addlist":
		n, e := cleanName(q["name"])
		if e != nil {
			return nil, e
		}
		b, e := base64.StdEncoding.DecodeString(q["data"])
		if e != nil {
			return nil, errors.New("The file could not be read")
		}
		d := listDir()
		if a == "addwall" {
			d = custDir()
			if !isPic(n) {
				return nil, errors.New(n + " is not a JPG or PNG picture")
			}
			if q["air"] == "1" {
				d = airDir()
				code := strings.ToUpper(strings.TrimSpace(q["code"]))
				if !airRe.MatchString(code) {
					return nil, errors.New("Use the three letter ICAO code, like PAL")
				}
				for _, x := range []string{".jpg", ".jpeg", ".png"} { // one picture per airline
					if _, e := os.Stat(filepath.Join(d, code+x)); e == nil && x != strings.ToLower(filepath.Ext(n)) {
						return nil, errors.New("There is already a picture for " + code + ". Remove it first")
					}
				}
				n = code + strings.ToLower(filepath.Ext(n))
			}
		} else if !strings.EqualFold(filepath.Ext(n), ".txt") {
			return nil, errors.New("Checklists are plain text files that end in .txt")
		}
		return nil, os.WriteFile(filepath.Join(d, n), b, 0o644)
	case "delwall":
		ws, _ := walls()
		for _, x := range ws {
			if key(x) == q["key"] {
				return nil, os.Remove(x.src)
			}
		}
		return nil, errors.New("That picture is no longer there")
	case "dellist":
		n, e := cleanName(q["name"] + ".txt")
		if e != nil {
			return nil, e
		}
		return nil, os.Remove(filepath.Join(listDir(), n))
	case "open":
		p := map[string]string{"air": airDir(), "cust": custDir(), "list": listDir(), "data": dataDir()}[q["what"]]
		if p == "" {
			return nil, errors.New("Unknown folder")
		}
		openFolder(p)
		return nil, nil
	}
	return nil, errors.New("Unknown request")
}
