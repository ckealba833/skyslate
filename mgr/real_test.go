package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"
)

/* other programs' entries must come through untouched, whatever the file looks like */
func TestStartList(t *testing.T) {
	const exe = `C:\Users\José & Co\Ünï\SkySlate.exe`
	list := func(in string) string {
		return "<?xml version=\"1.0\" encoding=\"Windows-1252\"?>\r\n<SimBase.Document Type=\"Launch\" version=\"1,0\">\r\n  <Descr>Launch</Descr>\r\n" + in + "</SimBase.Document>\r\n"
	}
	other := "  <Launch.Addon>\r\n    <Name>FenixBootstrapper</Name>\r\n    <Path>C:\\Program Files\\Fenix\\x.exe</Path>\r\n  </Launch.Addon>\r\n  <!-- <Launch.Addon><Name>Old</Name></Launch.Addon> -->\r\n"
	utf16 := func(s string) []byte {
		b := []byte{0xff, 0xfe}
		for _, c := range s {
			b = append(b, byte(c), byte(c>>8))
		}
		return b
	}
	for n, in := range map[string][]byte{"others": []byte(list(other)), "accents in windows-1252": []byte(list(strings.ReplaceAll(other, "Fenix\\x", "Jos\xe9\\x"))), "empty": []byte(emptyList), "bom": []byte("\ufeff" + list(other)),
		"unix lines": []byte(strings.ReplaceAll(list(other), "\r\n", "\n")), "one line": []byte(`<SimBase.Document><Launch.Addon><Name>A</Name></Launch.Addon></SimBase.Document>`), "utf-16": utf16(list(other))} {
		on, e := editList(in, exe)
		if e != nil {
			t.Fatal(n, e)
		}
		s, _ := listText(on)
		l, e := parseList(s)
		if e != nil || l.Addons[len(l.Addons)-1].Path != exe || l.Addons[len(l.Addons)-1].Name != appName {
			t.Fatal(n, e, s)
		}
		if again, _ := editList(on, exe); !bytes.Equal(again, on) {
			t.Fatal(n, "adding twice changes the file")
		}
		if off, e := editList(on, ""); e != nil || !bytes.Equal(off, in) && n != "one line" {
			t.Fatalf("%s: not the same after removing\n%q\n%q", n, off, in)
		}
	}
	for _, bad := range []string{"", "<SimBase.Document>", list(other) + "junk", "<a></a>", list("<Launch.Addon><Name>x</Launch.Addon>")} {
		if _, e := editList([]byte(bad), exe); e == nil {
			t.Fatalf("a broken file was changed: %q", bad)
		}
	}
}

func TestStartListFile(t *testing.T) {
	root := t.TempDir()
	t.Setenv("APPDATA", root)
	t.Setenv("LOCALAPPDATA", root)
	if writeList("x") == nil {
		t.Fatal("no MSFS folder, no error")
	}
	d := filepath.Join(root, "Microsoft Flight Simulator 2024")
	_ = os.MkdirAll(d, 0o755)
	_ = os.WriteFile(filepath.Join(d, "UserCfg.opt"), nil, 0o644)
	if e := writeList(`D:\SkySlate.exe`); e != nil {
		t.Fatal(e)
	}
	if p, off := listed(); p != `D:\SkySlate.exe` || off {
		t.Fatal(p, off)
	}
	if e := writeList(""); e != nil {
		t.Fatal(e)
	}
	if p, _ := listed(); p != "" {
		t.Fatal(p)
	}
	f := filepath.Join(d, "exe.xml")
	was := []byte("<SimBase.Document><Disabled>True</Disabled><Launch.Addon><Name>Other</Name></Launch.Addon></SimBase.Document>")
	_ = os.WriteFile(f, was, 0o644)
	if e := writeList("y.exe"); e != nil {
		t.Fatal(e)
	}
	if b, _ := os.ReadFile(f + ".before SkySlate"); !bytes.Equal(b, was) {
		t.Fatal("no copy of the file as it was")
	}
	if p, off := listed(); p != "y.exe" || !off {
		t.Fatal(p, off)
	}
}

func post(h http.HandlerFunc, host, path string, v any) *httptest.ResponseRecorder {
	b, _ := json.Marshal(v)
	r := httptest.NewRequest("POST", "http://"+host+path, bytes.NewReader(b))
	r.Host = host
	w := httptest.NewRecorder()
	h(w, r)
	return w
}

/* the page is only open while an aircraft calls, only answers the home network, and only with its key */
func TestRealTablet(t *testing.T) {
	old := quiet
	quiet = 300 * time.Millisecond
	defer func() { quiet = old }()
	h := &hub{key: newKey(), token: newKey()}
	h.tend()
	if h.page != nil {
		t.Fatal("open without an aircraft")
	}
	call := map[string]any{"key": h.key, "family": "777", "boot": "b1"}
	for _, x := range []struct {
		host string
		key  string
	}{{"evil.example:47831", h.key}, {"127.0.0.1:47831", "bad"}, {"127.0.0.1:47831", ""}} {
		if w := post(h.serveCockpit, x.host, "/cockpit", map[string]any{"key": x.key, "family": "777"}); w.Code != 403 {
			t.Fatal("let in", x)
		}
	}
	if (&hub{}).key != "" || post((&hub{}).serveCockpit, "127.0.0.1:1", "/cockpit", map[string]any{"key": "", "family": "777"}).Code != 403 {
		t.Fatal("an empty key was let in")
	}
	if w := post(h.serveCockpit, "127.0.0.1:47831", "/cockpit", call); w.Code != 200 || !strings.Contains(w.Body.String(), `"watching":false`) {
		t.Fatal(w.Code, w.Body)
	}
	if h.page == nil && h.pageErr == "" {
		t.Fatal("not open with an aircraft")
	}
	get := func(from, path, how string) *httptest.ResponseRecorder {
		r := httptest.NewRequest(how, path, nil)
		r.RemoteAddr = from + ":5000"
		w := httptest.NewRecorder()
		h.servePage(w, r)
		return w
	}
	if get("8.8.8.8", "/"+h.token+"/", "GET").Code != 404 || get("192.168.1.9", "/", "GET").Code != 404 || get("192.168.1.9", "/"+newKey()+"/state", "GET").Code != 404 {
		t.Fatal("let in a stranger")
	}
	if w := get("192.168.1.9", "/"+h.token+"/", "GET"); w.Code != 200 || !strings.Contains(w.Body.String(), "SkySlate") {
		t.Fatal(w.Code)
	}
	push := func(full bool, boot string, parts ...[]any) string {
		return post(h.serveCockpit, "127.0.0.1:47831", "/push", map[string]any{"key": h.key, "family": "777", "boot": boot, "full": full, "meta": map[string]any{"w": 1440}, "parts": parts}).Body.String()
	}
	if !strings.Contains(push(false, "b1", []any{"0", 2, "x", 0}), "again") {
		t.Fatal("took a screen without its start")
	}
	push(true, "b1", []any{"0", 1, "<div>", 12}, []any{"0.2", 2, "two", 0}, []any{"0.10", 2, "ten", 0}, []any{"0.10.1", 2, "deep", 0})
	if w := get("192.168.1.9", "/"+h.token+"/state?v=-1&c=1&b=b1", "GET").Body.String(); strings.Index(w, "two") > strings.Index(w, "ten") || !strings.Contains(w, "1440") {
		t.Fatal("order", w)
	}
	v := h.ver
	push(false, "b1", []any{"0", 1, "<div>", 5}, []any{"0.2", 2, "new", 0})
	if w := get("192.168.1.9", fmt.Sprintf("/%s/state?v=%d&c=1&b=b1", h.token, v), "GET").Body.String(); strings.Contains(w, "ten") || !strings.Contains(w, "new") {
		t.Fatal("only what changed", w)
	}
	if len(h.parts) != 2 {
		t.Fatal("parts that are gone were kept", len(h.parts))
	}
	go func() {
		time.Sleep(50 * time.Millisecond)
		r := httptest.NewRequest("POST", "/"+h.token+"/do", strings.NewReader(`[["tap","0.2",0.5,0.5,"DIV||"]]`))
		r.RemoteAddr = "192.168.1.9:1"
		h.servePage(httptest.NewRecorder(), r)
	}()
	if w := post(h.serveCockpit, "127.0.0.1:47831", "/wait", call).Body.String(); !strings.Contains(w, "tap") {
		t.Fatal("no touch", w)
	}
	for _, bad := range []string{"/../../../x.css", "/Pages/VCockpit/Instruments/../../../layout.json", "/Pages/VCockpit/Instruments/PMDGTablet/pmdg-777-300ER/PMDGTablet.js", "/x.css"} {
		if get("192.168.1.9", "/"+h.token+"/Pages"+bad, "GET").Code == 200 {
			t.Fatal("gave away", bad)
		}
	}
	if s := h.status(); !s.Both || !s.Tablet || s.Cockpit == "" {
		t.Fatal(s)
	}
	time.Sleep(350 * time.Millisecond)
	h.tend()
	if h.page != nil || len(h.parts) > 0 {
		t.Fatal("still open after the aircraft left")
	}
}

/* a long flight: thousands of calls, and opening and closing over and over, leave nothing behind */
func TestRealTabletMemory(t *testing.T) {
	h := &hub{key: newKey(), token: newKey()}
	run := func(n int) (uint64, int) {
		for i := range n {
			pic := fmt.Sprintf("p%d", i)
			post(h.serveCockpit, "127.0.0.1:1", "/push", map[string]any{"key": h.key, "family": "dc6", "boot": "b", "full": i%50 == 0, "meta": map[string]any{"w": 1}, "pics": map[string]string{pic: strings.Repeat("x", 5000)},
				"parts": [][]any{{"0", 1, "a", 3}, {fmt.Sprintf("0.%d", i%3), 2, `<canvas data-pic="` + pic + `">` + strings.Repeat("y", 2000), 0}}, "scroll": [][]any{{fmt.Sprintf("0.%d", i), i}}})
			r := httptest.NewRequest("POST", "/"+h.token+"/do", strings.NewReader(`[["move",1,2]]`))
			r.RemoteAddr = "10.0.0.2:1"
			h.servePage(httptest.NewRecorder(), r)
			r = httptest.NewRequest("GET", "/"+h.token+"/state?v=-1", nil)
			r.RemoteAddr = "10.0.0.2:1"
			h.servePage(httptest.NewRecorder(), r)
			if i%50 == 0 {
				h.mu.Lock()
				h.cockpit = time.Time{}
				h.mu.Unlock()
				h.tend()
			}
		}
		runtime.GC()
		time.Sleep(50 * time.Millisecond)
		runtime.GC()
		m := runtime.MemStats{}
		runtime.ReadMemStats(&m)
		return m.HeapAlloc, runtime.NumGoroutine()
	}
	a, g := run(3000)
	b, g2 := run(20000)
	t.Logf("memory %d KB, then %d KB. Tasks %d, then %d", a>>10, b>>10, g, g2)
	if b > a+300<<10 || g2 > g+2 {
		t.Fatal("grows")
	}
}
