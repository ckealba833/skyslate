package main

/* The real tablet. MSFS starts this app hidden (exe.xml), and it only waits. When a PMDG aircraft with SkySlate is
   loaded, its tablet calls here every few seconds, and only then the page for an iPad or phone is opened to the
   home network. While someone looks, the cockpit sends the parts of its screen that changed (link/link.js), and gets
   the touches back. When the calls stop, the page closes again. */

import (
	"bytes"
	"compress/gzip"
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
	"path"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"
)

var cockpitPorts = []int{47831, 47832} // on this PC only
const pagePort = 47840                 // on the home network, always the same so a bookmark keeps working

var quiet = 60 * time.Second     // no call from the cockpit for this long: the page closes
var gone = 25 * time.Second      // and for this long: the page says the cockpit is away
const watched = 25 * time.Second // the real tablet asks at least this often while it is looked at

var cssRe = regexp.MustCompile(`(?i)(url\(\s*["']?)(?:coui://html_ui)?/Pages/`)
var picRe = regexp.MustCompile(`data-pic=\\?"([a-z0-9]+)`)

type hub struct {
	mu       sync.Mutex
	key      string // for the cockpit
	token    string // for the real tablet, in its address
	keep     bool   // the app's window is open: show the page even without an aircraft
	family   string
	cockpit  time.Time // last call from the aircraft
	tablet   time.Time // last look from a real tablet
	answered time.Time // the cockpit has taken a touch
	boot     string    // which cockpit screen this is. A new one starts from nothing
	ver      int       // goes up with every change
	meta     part
	parts    map[string]part // the screen, by place
	pics     map[string]part // drawings, such as the DC-6 map
	scroll   map[string]part
	touches  []json.RawMessage // waiting for the cockpit
	changed  chan struct{}     // closed when there is something new
	page     *http.Server
	pageErr  string
}
type part struct {
	v int
	j json.RawMessage
}
type realState struct {
	On      bool     `json:"on"`
	URL     string   `json:"url"`
	Others  []string `json:"others"`
	Listed  bool     `json:"listed"`
	Off     bool     `json:"off"` // MSFS's list is switched off
	Cockpit string   `json:"cockpit"`
	Tablet  bool     `json:"tablet"`
	Both    bool     `json:"both"`
	Err     string   `json:"err"`
}

func newKey() string { b := make([]byte, 16); _, _ = rand.Read(b); return hex.EncodeToString(b) }
func eq(a, b string) bool {
	return len(b) == 32 && subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1
}

/* what a tablet in the cockpit is told. Nothing at all while this is switched off */
func cockpitLink(fam string) []byte {
	s := loadSettings()
	if !s.Real {
		return nil
	}
	b, _ := json.Marshal(map[string]any{"ports": cockpitPorts, "key": s.Key, "family": fam})
	return []byte("window.SKYSLATE_LINK=" + string(b) + ";\n")
}

/* this PC's address on the home network, the one it uses for the internet first */
func addresses() (o []string) {
	if a := os.Getenv("SKYSLATE_LAN"); a != "" { // for tests
		return []string{a}
	}
	if c, e := net.Dial("udp4", "192.0.2.1:9"); e == nil { // nothing is sent
		if a, ok := c.LocalAddr().(*net.UDPAddr); ok && a.IP.IsPrivate() {
			o = append(o, a.IP.String())
		}
		_ = c.Close()
	}
	is, _ := net.Interfaces()
	for _, i := range is {
		if i.Flags&net.FlagUp == 0 || i.Flags&net.FlagLoopback != 0 {
			continue
		}
		as, _ := i.Addrs()
		for _, a := range as {
			if n, ok := a.(*net.IPNet); ok && n.IP.To4() != nil && n.IP.IsPrivate() && !slices.Contains(o, n.IP.String()) {
				o = append(o, n.IP.String())
			}
		}
	}
	return
}
func (h *hub) status() realState {
	h.mu.Lock()
	defer h.mu.Unlock()
	r := realState{Tablet: time.Since(h.tablet) < watched, Both: time.Since(h.answered) < 10*time.Minute, Err: h.pageErr}
	if time.Since(h.cockpit) < quiet {
		r.Cockpit = label(h.family)
	}
	return r
}

/* call with h.mu held */
func (h *hub) wake() {
	if h.changed != nil {
		close(h.changed)
		h.changed = nil
	}
}
func (h *hub) clear() {
	h.meta, h.parts, h.pics, h.scroll, h.touches = part{}, map[string]part{}, map[string]part{}, map[string]part{}, nil
	h.ver++
}

/* wait until ready says so, or the time is up */
func (h *hub) await(r *http.Request, most time.Duration, ready func() bool) {
	end := time.After(most)
	for {
		h.mu.Lock()
		if ready() {
			h.mu.Unlock()
			return
		}
		if h.changed == nil {
			h.changed = make(chan struct{})
		}
		c := h.changed
		h.mu.Unlock()
		select {
		case <-c:
		case <-end:
			return
		case <-r.Context().Done():
			return
		}
	}
}

/* open or close the page on the home network, as needed */
func (h *hub) tend() {
	h.mu.Lock()
	defer h.mu.Unlock()
	want := h.keep || time.Since(h.cockpit) < quiet
	if want && h.page == nil {
		l, e := net.Listen("tcp4", fmt.Sprintf(":%d", pagePort))
		if e != nil {
			h.pageErr = fmt.Sprintf("Another program uses port %d on this PC", pagePort)
			return
		}
		h.pageErr = ""
		h.page = &http.Server{Handler: http.HandlerFunc(h.servePage), ReadTimeout: 15 * time.Second, WriteTimeout: 40 * time.Second, IdleTimeout: 30 * time.Second, MaxHeaderBytes: 16 << 10}
		go func(s *http.Server) { _ = s.Serve(l) }(h.page)
	} else if !want && h.page != nil {
		_ = h.page.Close()
		h.page = nil
		h.clear()
		h.wake()
	}
}

/* from the cockpit, on this PC */
func (h *hub) serveCockpit(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Cache-Control", "no-store")
	host, _, _ := net.SplitHostPort(r.Host)
	if host != "127.0.0.1" || r.Method != "POST" {
		http.Error(w, "no", 403)
		return
	}
	var q struct {
		Key, Family, Boot string
		URL, Pic          string
		Full              bool
		Meta              json.RawMessage
		Parts             [][]json.RawMessage // place, depth, html, children
		Pics              map[string]json.RawMessage
		Scroll            [][]json.RawMessage
	}
	if json.NewDecoder(io.LimitReader(r.Body, 24<<20)).Decode(&q) != nil || !eq(q.Key, h.key) {
		http.Error(w, "no", 403)
		return
	}
	if r.URL.Path == "/status" { // the app's window asks the hidden one
		_ = json.NewEncoder(w).Encode(h.status())
		return
	}
	if !slices.Contains(families, q.Family) {
		http.Error(w, "no", 403)
		return
	}
	h.mu.Lock()
	h.cockpit, h.family = time.Now(), q.Family
	watching := time.Since(h.tablet) < watched
	h.mu.Unlock()
	h.tend()
	o := map[string]any{"watching": watching}
	switch r.URL.Path {
	case "/cockpit": // the address goes to the cockpit too, which shows it as a QR code
		us := []string{}
		for _, a := range addresses() {
			us = append(us, fmt.Sprintf("http://%s:%d/%s/", a, pagePort, h.token))
		}
		o["urls"] = us
	case "/push":
		h.mu.Lock()
		if q.Full {
			h.clear()
			h.boot = q.Boot
		}
		if q.Boot != h.boot {
			o["again"] = true // the start of this screen is missing
		} else {
			h.take(q.Meta, q.Parts, q.Pics, q.Scroll)
		}
		h.mu.Unlock()
	case "/fetch": // a chart that the sim cannot copy: get it from its own address
		d := fetchPic(q.URL)
		h.mu.Lock()
		if ok := d != "" && q.Boot == h.boot && q.Pic != ""; ok {
			b, _ := json.Marshal(d)
			h.ver++
			h.pics[q.Pic] = part{h.ver, b}
			h.wake()
			o["ok"] = true
		}
		h.mu.Unlock()
	case "/wait":
		h.await(r, 12*time.Second, func() bool { return len(h.touches) > 0 })
		h.mu.Lock()
		o["events"], h.touches = h.touches, nil
		if len(o["events"].([]json.RawMessage)) > 0 {
			h.answered = time.Now()
		}
		h.mu.Unlock()
	default:
		http.Error(w, "no", 403)
		return
	}
	_ = json.NewEncoder(w).Encode(o)
}

/* a picture from the internet as a data address, or nothing. Only https, and only pictures */
var picClient = &http.Client{Timeout: 20 * time.Second, CheckRedirect: func(r *http.Request, via []*http.Request) error {
	if r.URL.Scheme != "https" || len(via) > 5 {
		return errors.New("no")
	}
	return nil
}}

func fetchPic(u string) string {
	if !strings.HasPrefix(u, "https://") {
		return ""
	}
	r, e := picClient.Get(u)
	if e != nil {
		return ""
	}
	defer r.Body.Close()
	b, e := io.ReadAll(io.LimitReader(r.Body, 12<<20))
	t := http.DetectContentType(b)
	if e != nil || r.StatusCode != 200 || !slices.Contains([]string{"image/png", "image/jpeg", "image/webp", "image/gif"}, t) {
		return ""
	}
	return "data:" + t + ";base64," + base64.StdEncoding.EncodeToString(b)
}

/* keep what the cockpit sent. Call with h.mu held */
func (h *hub) take(meta json.RawMessage, parts [][]json.RawMessage, pics map[string]json.RawMessage, scroll [][]json.RawMessage) {
	h.ver++
	if len(meta) > 0 && string(meta) != "null" {
		h.meta = part{h.ver, meta}
	}
	text := func(j json.RawMessage) (s string) { _ = json.Unmarshal(j, &s); return }
	used := func(p part) []string {
		var o []string
		for _, m := range picRe.FindAllSubmatch(p.j, -1) {
			o = append(o, string(m[1]))
		}
		return o
	}
	for _, x := range parts {
		if len(x) != 4 {
			continue
		}
		p, n := text(x[0]), 0
		b, _ := json.Marshal(x)
		h.parts[p] = part{h.ver, b}
		if text2 := string(x[1]); text2 == "1" {
			_ = json.Unmarshal(x[3], &n)
		}
		for k := range h.parts { // what was below it and is gone now
			if t, ok := strings.CutPrefix(k, p+"."); ok {
				i, _ := strconv.Atoi(strings.SplitN(t, ".", 2)[0])
				if i >= n {
					delete(h.parts, k)
				}
			}
		}
	}
	for k, j := range pics {
		h.pics[k] = part{h.ver, j}
	}
	if len(pics) > 0 { // drawings that are no longer on the screen
		on := map[string]bool{}
		for _, p := range h.parts {
			for _, k := range used(p) {
				on[k] = true
			}
		}
		for k := range h.pics {
			if !on[k] {
				delete(h.pics, k)
			}
		}
	}
	for _, x := range scroll {
		if len(x) == 2 {
			b, _ := json.Marshal(x)
			h.scroll[text(x[0])] = part{h.ver, b}
		}
	}
	for k := range h.scroll {
		if !slices.ContainsFunc(scroll, func(x []json.RawMessage) bool { return len(x) == 2 && text(x[0]) == k }) && len(h.scroll) > 200 {
			delete(h.scroll, k)
		}
	}
	h.wake()
}

/* everything newer than version v, in the order of its place on the screen. Call with h.mu held */
func (h *hub) since(v int) map[string]any {
	o := map[string]any{"cockpit": label(h.family), "boot": h.boot, "ver": h.ver}
	if h.meta.v > v {
		o["meta"] = h.meta.j
	}
	list := func(m map[string]part) (l []json.RawMessage) {
		ks := make([]string, 0, len(m))
		for k, p := range m {
			if p.v > v {
				ks = append(ks, k)
			}
		}
		slices.SortFunc(ks, func(a, b string) int {
			return slices.CompareFunc(strings.Split(a, "."), strings.Split(b, "."), func(x, y string) int { i, _ := strconv.Atoi(x); j, _ := strconv.Atoi(y); return i - j })
		})
		for _, k := range ks {
			l = append(l, m[k].j)
		}
		return
	}
	o["parts"], o["scroll"] = list(h.parts), list(h.scroll)
	pics := map[string]json.RawMessage{}
	for k, p := range h.pics {
		if p.v > v {
			pics[k] = p.j
		}
	}
	o["pics"] = pics
	return o
}

/* pictures, fonts and styles of the tablets, straight from the packages on this PC. Nothing else in them can be read */
func (h *hub) servePart(w http.ResponseWriter, r *http.Request, p string) {
	p = path.Clean("/" + p)
	t := map[string]string{".css": "text/css; charset=utf-8", ".ttf": "font/ttf", ".woff": "font/woff", ".woff2": "font/woff2", ".otf": "font/otf", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".gif": "image/gif"}[strings.ToLower(path.Ext(p))]
	if t == "" || !strings.HasPrefix(strings.ToLower(p), "/pages/vcockpit/instruments/") {
		http.NotFound(w, r)
		return
	}
	com := filepath.Join(packages(), "Community")
	es, _ := os.ReadDir(com)
	var dirs []string
	for _, e := range es {
		n := strings.ToLower(e.Name())
		if strings.HasPrefix(n, "skyslate-") {
			dirs = slices.Insert(dirs, 0, e.Name())
		} else if strings.HasPrefix(n, "pmdg-aircraft-") {
			dirs = append(dirs, e.Name())
		}
	}
	for _, d := range dirs {
		if f := filepath.Join(com, d, "html_ui", filepath.FromSlash(p)); isFile(f) {
			w.Header().Set("Content-Type", t)
			w.Header().Set("Cache-Control", "private, max-age=600")
			if strings.HasPrefix(t, "text/css") { // its own links start at /Pages/, and here they need the key in front
				b, _ := os.ReadFile(f)
				_, _ = w.Write(cssRe.ReplaceAll(b, []byte("${1}/"+h.token+"/Pages/")))
				return
			}
			http.ServeFile(w, r, f)
			return
		}
	}
	http.NotFound(w, r)
}

/* from the real tablet, on the home network */
func (h *hub) servePage(w http.ResponseWriter, r *http.Request) {
	ip, _, _ := net.SplitHostPort(r.RemoteAddr)
	a := net.ParseIP(ip)
	p := strings.Split(strings.Trim(r.URL.Path, "/"), "/")
	if a == nil || !(a.IsPrivate() || a.IsLoopback() || a.IsLinkLocalUnicast()) || !eq(p[0], h.token) {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Referrer-Policy", "no-referrer")
	switch {
	case len(p) == 1 && r.Method == "GET":
		if !strings.HasSuffix(r.URL.Path, "/") {
			http.Redirect(w, r, "/"+p[0]+"/", http.StatusFound)
			return
		}
		b, _ := assets.ReadFile("assets/real.html")
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Content-Security-Policy", "default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'unsafe-inline'; img-src 'self' data: blob: https:; media-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'")
		_, _ = w.Write(b)
	case len(p) == 2 && p[1] == "awake.mp4" && r.Method == "GET": // a still, silent film. While it plays, a tablet keeps its screen on
		b, _ := assets.ReadFile("assets/awake.mp4")
		w.Header().Set("Content-Type", "video/mp4")
		http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(b))
	case len(p) == 2 && p[1] == "state" && r.Method == "GET": // waits for something new, up to 15 seconds
		v, _ := strconv.Atoi(r.URL.Query().Get("v"))
		h.mu.Lock()
		h.tablet = time.Now()
		if r.URL.Query().Get("b") != h.boot || v > h.ver {
			v = -1
		}
		h.mu.Unlock()
		here := func() bool { return time.Since(h.cockpit) < gone }
		was := r.URL.Query().Get("c") == "1"
		h.await(r, 15*time.Second, func() bool { return here() != was || here() && h.ver > v && h.meta.j != nil })
		h.mu.Lock()
		h.tablet = time.Now()
		o := map[string]any{"cockpit": ""}
		if here() {
			o = h.since(v)
		}
		b, _ := json.Marshal(o)
		h.mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		if len(b) > 2000 && strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") {
			w.Header().Set("Content-Encoding", "gzip")
			z, _ := gzip.NewWriterLevel(w, gzip.BestSpeed)
			_, _ = z.Write(b)
			_ = z.Close()
			return
		}
		_, _ = w.Write(b)
	case len(p) == 2 && p[1] == "do" && r.Method == "POST":
		var l []json.RawMessage
		if json.NewDecoder(io.LimitReader(r.Body, 64<<10)).Decode(&l) != nil {
			http.Error(w, "no", 400)
			return
		}
		h.mu.Lock()
		h.tablet = time.Now()
		if h.touches = append(h.touches, l...); len(h.touches) > 1500 { // nobody takes them
			h.touches = nil
		}
		h.wake()
		h.mu.Unlock()
		w.WriteHeader(204)
	case len(p) > 2 && p[1] == "Pages" && r.Method == "GET":
		h.servePart(w, r, strings.Join(p[1:], "/"))
	default:
		http.NotFound(w, r)
	}
}

/* listen for the cockpit. false when the other copy of this app already does */
func (h *hub) listen() bool {
	for _, p := range cockpitPorts {
		if askHidden(p, h.key) != nil {
			return false
		}
	}
	for _, p := range cockpitPorts {
		l, e := net.Listen("tcp4", fmt.Sprintf("127.0.0.1:%d", p))
		if e != nil {
			continue
		}
		s := http.Server{Handler: http.HandlerFunc(h.serveCockpit), ReadTimeout: 10 * time.Second, WriteTimeout: 40 * time.Second, IdleTimeout: 2 * time.Minute, MaxHeaderBytes: 16 << 10}
		go func() { _ = s.Serve(l) }()
		return true
	}
	return false
}
func askHidden(port int, key string) *realState {
	c := http.Client{Timeout: 700 * time.Millisecond}
	defer c.CloseIdleConnections()
	b, _ := json.Marshal(map[string]string{"key": key})
	r, e := c.Post(fmt.Sprintf("http://127.0.0.1:%d/status", port), "text/plain", strings.NewReader(string(b)))
	if e != nil {
		return nil
	}
	defer r.Body.Close()
	s := realState{}
	if r.StatusCode != 200 || json.NewDecoder(io.LimitReader(r.Body, 1<<16)).Decode(&s) != nil {
		return nil
	}
	return &s
}

/* started by MSFS: no window, and gone when MSFS is */
func waitHidden() {
	s := loadSettings()
	if !s.Real || s.Key == "" {
		return
	}
	h := &hub{key: s.Key, token: s.Token}
	up, seen, gone, began := false, false, 0, time.Now()
	for {
		if !up {
			up = h.listen()
		}
		h.tend()
		if simRunning() {
			seen, gone = true, 0
		} else if gone++; seen && gone > 2 || !seen && time.Since(began) > 5*time.Minute {
			return
		}
		time.Sleep(5 * time.Second)
	}
}

/* while the app's window is open */
var winMu sync.Mutex
var win *hub
var winUp bool

func windowHub() {
	winMu.Lock()
	defer winMu.Unlock()
	s := loadSettings()
	if !s.Real {
		if win != nil {
			win.mu.Lock()
			win.keep, win.cockpit, win.key, win.token = false, time.Time{}, "", ""
			win.mu.Unlock()
			win.tend()
		}
		return
	}
	if win == nil {
		win = &hub{}
	}
	win.mu.Lock()
	win.key, win.token = s.Key, s.Token
	win.mu.Unlock()
	if !winUp {
		winUp = win.listen()
	}
	win.mu.Lock()
	win.keep = winUp
	win.mu.Unlock()
	win.tend()
}
func realStatus() realState {
	s := loadSettings()
	if !s.Real {
		return realState{}
	}
	windowHub()
	winMu.Lock()
	up := winUp
	winMu.Unlock()
	r := win.status()
	if !up {
		for _, p := range cockpitPorts {
			if x := askHidden(p, s.Key); x != nil {
				r = *x
				break
			}
		}
	}
	r.On = true
	for i, a := range addresses() {
		u := fmt.Sprintf("http://%s:%d/%s/", a, pagePort, s.Token)
		if i == 0 {
			r.URL = u
		} else {
			r.Others = append(r.Others, u)
		}
	}
	path, off := listed()
	r.Listed, r.Off = path != "" && same(path, exePath()), off
	return r
}

/* switch the real tablet on or off: the start list, and the tablets that are installed */
func setReal(on bool) ([]string, error) {
	s := loadSettings()
	if on {
		if s.Key == "" {
			s.Key = newKey()
		}
		s.Token = newKey() // an old address stops working
		if e := writeList(exePath()); e != nil {
			return nil, e
		}
	} else if e := writeList(""); e != nil {
		return nil, e
	}
	s.Real = on
	if e := saveSettings(s); e != nil {
		return nil, e
	}
	windowHub()
	var notes []string
	for _, f := range families {
		switch x := family(f); {
		case x.Status == "ok" && x.Apply:
			if _, e := install(f, false); e != nil {
				return nil, fmt.Errorf("PMDG %s: %w", label(f), e)
			}
		case on && x.Status == "new":
			notes = append(notes, "Update the "+label(f)+" tablet to use it with your real tablet")
		}
	}
	return notes, nil
}

/* SkySlate.exe was moved: put the new place in the start list, as soon as MSFS is closed */
func fixList() {
	if s := loadSettings(); s.Real && !simRunning() {
		if p, _ := listed(); p != "" && !same(p, exePath()) {
			_ = writeList(exePath())
		}
	}
}

var errClosed = errors.New("MSFS is running. Close it first, then try again")

func hiddenStart() bool { return len(os.Args) > 1 && os.Args[1] == waitArg }
