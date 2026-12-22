package main

import (
	"archive/zip"
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

const loader = "<script>\n  window.pmdg_tablet_path = \"x\";\n</script>\n<script type=\"text/html\" import-script=\"/Pages/VCockpit/Instruments/PMDGTablet/%s/PMDGTablet.js\"></script>"

func tree(t *testing.T) string {
	root := t.TempDir()
	t.Setenv("SKYSLATE_DATA", filepath.Join(root, "data"))
	for pkg, v := range map[string]string{"pmdg-aircraft-77w": "pmdg-777-300ER", "pmdg-aircraft-738": "pmdg-737-800"} {
		d := filepath.Join(root, "Files", "Community", pkg, "html_ui", "Pages", "VCockpit", "Instruments", "PMDGTablet", v)
		if e := os.MkdirAll(d, 0o755); e != nil {
			t.Fatal(e)
		}
		for _, f := range []string{"PMDGTabletCA.html", "PMDGTabletFO.html", "PMDGTablet.js"} {
			_ = os.WriteFile(filepath.Join(d, f), []byte(fmt.Sprintf(loader, v)), 0o644)
		}
	}
	if e := setup(); e != nil {
		t.Fatal(e)
	}
	t.Setenv("SKYSLATE_BACKUP", filepath.Join(root, "Tools", "SkySlate backup"))
	t.Setenv("SKYSLATE_TABLETS", filepath.Join(root, "github"))
	setUp("", "")
	ixMu.Lock()
	ix = nil
	ixMu.Unlock()
	plFiles = nil
	publish(t, map[string]string{"777": "1.0.0", "737": "1.0.0", "dc6": "1.0.0"}, "1.0.0")
	check("", false)
	if e := setPackages(filepath.Join(root, "Files", "Community")); e != nil {
		t.Fatal(e)
	}
	return filepath.Join(root, "Files", "Community")
}
func TestInstallIsSeparateAndReversible(t *testing.T) {
	com := tree(t)
	if _, e := install("777", false); e != nil {
		t.Fatal(e)
	}
	if s := family("777").Status; s != "ok" {
		t.Fatal(s)
	}
	if isDir(filepath.Join(com, "skyslate-737")) {
		t.Fatal("737 was touched")
	}
	if _, e := install("737", false); e != nil {
		t.Fatal(e)
	}
	b, _ := os.ReadFile(filepath.Join(com, "skyslate-777", "html_ui", "Pages", "VCockpit", "Instruments", "PMDGTablet", "pmdg-777-300ER", "PMDGTabletCA.html"))
	if !strings.Contains(string(b), "SkySlate777/skyslate.js") {
		t.Fatal("loader not extended")
	}
	if e := uninstall("777"); e != nil || isDir(filepath.Join(com, "skyslate-777")) || !isDir(filepath.Join(com, "skyslate-737")) {
		t.Fatal("uninstall", e)
	}
}
func TestCustomFolder(t *testing.T) {
	com := tree(t)
	lib := filepath.Join(filepath.Dir(filepath.Dir(com)), "Add-on library & more [x]")
	if e := os.MkdirAll(filepath.Join(lib, "Aircraft"), 0o755); e != nil {
		t.Fatal(e)
	}
	t.Setenv("APPDATA", filepath.Join(filepath.Dir(lib), "roaming"))
	cfg := filepath.Join(os.Getenv("APPDATA"), "MSFS Addon Manager")
	_ = os.MkdirAll(cfg, 0o755)
	b, _ := json.Marshal(map[string]any{"library_roots": []string{lib}})
	_ = os.WriteFile(filepath.Join(cfg, "config.json"), b, 0o644)
	in, on, ac := filepath.Join(lib, "skyslate-777"), filepath.Join(com, "skyslate-777"), filepath.Join(lib, "Aircraft", "skyslate-777")
	want := func(what string, off bool, dir string) {
		t.Helper()
		f := family("777")
		es, _ := os.ReadDir(lib)
		if f.Status != "ok" || f.Off != off || f.Dir != dir || isDir(on) == off {
			t.Fatalf("%s: %+v", what, f)
		}
		for _, e := range es {
			if strings.HasPrefix(e.Name(), ".") {
				t.Fatal(what, "left", e.Name())
			}
		}
	}
	must := func(e error) {
		t.Helper()
		if e != nil {
			t.Fatal(e)
		}
	}
	/* a normal install, as before, moves into the library when that is chosen */
	_, e := install("777", false)
	must(e)
	must(setHome(lib))
	want("moved to library", false, lib)
	if !same(linkTo(on), in) {
		t.Fatal("no link", linkTo(on))
	}
	/* a reinstall keeps the link, and a switched off tablet stays off */
	_, e = install("777", false)
	must(e)
	want("reinstalled", false, lib)
	must(os.Remove(on))
	libAt = time.Time{}
	want("switched off", true, lib)
	_, e = install("777", false)
	must(e)
	want("updated while off", true, lib)
	/* sorted into another library folder with MSFS Addon Manager */
	must(os.Rename(in, ac))
	libAt = time.Time{}
	must(switchOn("777", ac))
	want("sorted", false, filepath.Join(lib, "Aircraft"))
	_, e = install("777", false)
	must(e)
	want("reinstalled there", false, filepath.Join(lib, "Aircraft"))
	must(setHome(""))
	want("back in Community", false, com)
	if linkTo(on) != "" || exists(ac) {
		t.Fatal("not a clean move")
	}
	/* an aircraft that is in the library but switched off still gets the tablet */
	must(os.Rename(filepath.Join(com, "pmdg-aircraft-77w"), filepath.Join(lib, "pmdg-aircraft-77w")))
	must(os.WriteFile(filepath.Join(lib, "pmdg-aircraft-77w", "manifest.json"), []byte("{}"), 0o644))
	libAt = time.Time{}
	if vs, _ := scan("777"); len(vs) != 1 {
		t.Fatal("aircraft in library not found")
	}
	must(setHome(lib))
	must(uninstall("777"))
	if exists(on) || exists(in) || !isDir(filepath.Join(lib, "pmdg-aircraft-77w")) {
		t.Fatal("uninstall")
	}
	/* never replace a folder SkySlate did not make */
	must(os.Mkdir(in, 0o755))
	if _, e = install("777", false); e == nil {
		t.Fatal("foreign folder replaced")
	}
	must(os.Remove(in))
	must(os.Mkdir(on, 0o755))
	if _, e = install("777", false); e == nil || exists(in) {
		t.Fatal("half an install was left behind")
	}
	if setHome(filepath.Join(com, "pmdg-aircraft-738")) == nil || setHome("relative") == nil {
		t.Fatal("bad folder accepted")
	}
}

/* made-up tablets, published the way GitHub does it */
func publish(t *testing.T, vs map[string]string, app string) {
	d := localTablets()
	_ = os.MkdirAll(d, 0o755)
	x := Index{map[string]Tablet{}}
	for f, v := range vs {
		var b bytes.Buffer
		z := zip.NewWriter(&b)
		fs := map[string]string{"core.js": "/* " + v + " */", "checklist.txt": "[A]\n", "icons/a.jpg": "i"}
		if f == "dc6" {
			fs = map[string]string{"dc6.js": "/* " + v + " */", "dc6.html": "p", "smoke.xml": "<!-- DC6_RS_SMOKE_ENG4 -->", "fonts/a.ttf": "f"}
		}
		for n, c := range fs {
			w, _ := z.Create(n)
			_, _ = w.Write([]byte(c))
		}
		_ = z.Close()
		x.Tablets[f] = Tablet{v, []News{{v, []string{"New in " + v}}}, app, zipName(f, v), int64(b.Len()), sum(b.Bytes())}
		_ = os.WriteFile(filepath.Join(d, zipName(f, v)), b.Bytes(), 0o644)
	}
	b, _ := json.Marshal(x)
	_ = os.WriteFile(filepath.Join(d, indexFile), b, 0o644)
	setUp("", "")
}
func TestTabletsUpdateOnTheirOwn(t *testing.T) {
	com := tree(t)
	dc6Tree(t, com)
	for _, f := range families {
		if _, e := install(f, false); e != nil {
			t.Fatal(e)
		}
	}
	read := func(p string) string {
		b, _ := os.ReadFile(filepath.Join(com, filepath.FromSlash(p)))
		return string(b)
	}
	st := func(what, a, b, c string) {
		t.Helper()
		for i, w := range []string{a, b, c} {
			if s := family(families[i]).Status; s != w {
				t.Fatal(what, families[i], s, w)
			}
		}
	}
	st("installed", "ok", "ok", "ok")
	was := read("skyslate-777/layout.json") + read("skyslate-737/layout.json")
	/* only the DC-6 has something new */
	publish(t, map[string]string{"777": "1.0.0", "737": "1.0.0", "dc6": "1.10.0"}, "1.0.0")
	check("", false)
	st("published", "ok", "ok", "new")
	if f := family("dc6"); f.Size == 0 || f.News[0].V != "1.10.0" {
		t.Fatal(f)
	}
	/* a plain reinstall stays on the version it had, even with GitHub out of reach */
	gh := localTablets()
	t.Setenv("SKYSLATE_TABLETS", filepath.Join(gh, "gone"))
	plFiles = nil
	if _, e := install("dc6", false); e != nil || family("dc6").Version != "1.0.0" {
		t.Fatal(e)
	}
	if _, e := install("dc6", true); e == nil || family("dc6").Version != "1.0.0" {
		t.Fatal("an update without a download")
	}
	t.Setenv("SKYSLATE_TABLETS", gh)
	if _, e := install("dc6", true); e != nil {
		t.Fatal(e)
	}
	st("updated", "ok", "ok", "ok")
	if !strings.Contains(read("skyslate-dc6/"+instr+"/SkySlateDC6/dc6.js"), "1.10.0") || was != read("skyslate-777/layout.json")+read("skyslate-737/layout.json") {
		t.Fatal("the other tablets were touched")
	}
	if kept("dc6", "1.0.0") || !kept("dc6", "1.10.0") || !kept("777", "1.0.0") {
		t.Fatal("downloads kept")
	}
	/* a changed download is refused, and what is installed stays */
	publish(t, map[string]string{"777": "2.0.0", "737": "1.0.0", "dc6": "1.10.0"}, "1.0.0")
	check("", false)
	_ = os.WriteFile(filepath.Join(gh, zipName("777", "2.0.0")), []byte("x"), 0o644)
	if _, e := install("777", true); e == nil || family("777").Version != "1.0.0" {
		t.Fatal("a wrong download was accepted")
	}
	/* a tablet that needs a newer app says so */
	publish(t, map[string]string{"777": "2.0.0", "737": "1.0.0", "dc6": "1.10.0"}, "99.0.0")
	check("", false)
	if _, e := install("777", true); e == nil || !family("777").NeedApp {
		t.Fatal("too old an app")
	}
}
func TestBackup(t *testing.T) {
	com := tree(t)
	dc6Tree(t, com)
	s := httptest.NewServer(http.HandlerFunc(backupHandler))
	defer s.Close()
	send := func(key, fam string, n int, data string) int {
		r, e := http.Post(s.URL+"/backup", "text/plain", strings.NewReader(fmt.Sprintf(`{"key":"%s","family":"%s","flights":%d,"data":%s}`, key, fam, n, data)))
		if e != nil {
			t.Fatal(e)
		}
		r.Body.Close()
		return r.StatusCode
	}
	if send("wrong", "777", 1, `{"book":[1]}`) != 403 || send(backupKey(), "777", 1, `{"../x":1}`) != 403 || len(backups()) != 0 {
		t.Fatal("anyone can write")
	}
	if send(backupKey(), "777", 14, `{"book":[1,2],"theme":"day"}`) != 200 || send(backupKey(), "dc6", 3, `{"LOG":"[[1]]"}`) != 200 {
		t.Fatal("refused")
	}
	/* a tablet that lost everything must not wipe out the good copy */
	if send(backupKey(), "777", 0, `{"theme":"day"}`) != 200 {
		t.Fatal("refused")
	}
	l := backups()
	var good string
	for _, b := range l {
		if b.Family == "777" && b.Flights == 14 && b.Older {
			good = b.File
		}
	}
	if len(l) != 3 || good == "" {
		t.Fatal(l)
	}
	if _, e := restore(good); e == nil {
		t.Fatal("restored to an aircraft without a tablet")
	}
	if _, e := install("777", false); e != nil {
		t.Fatal(e)
	}
	if _, e := restore("../settings.json"); e == nil {
		t.Fatal("path")
	}
	if n, e := restore(good); e != nil || n != "777" || family("777").Apply {
		t.Fatal(e)
	}
	b, _ := os.ReadFile(filepath.Join(com, "skyslate-777", filepath.FromSlash(instr), "SkySlate777", "skyslate.js"))
	if !strings.Contains(string(b), `"restore":{"data":{"book":[1,2]`) || !strings.Contains(string(b), backupKey()) {
		t.Fatal("not in the tablet")
	}
	/* the app's own files */
	_ = os.WriteFile(filepath.Join(listDir(), "Mine.txt"), []byte("x"), 0o644)
	c := loadSettings()
	c.Liveries["my jet"] = "PAL"
	_ = saveSettings(c)
	if e := backupApp(); e != nil {
		t.Fatal(e)
	}
	_ = os.Remove(filepath.Join(listDir(), "Mine.txt"))
	delete(c.Liveries, "my jet")
	_ = saveSettings(c)
	if restoreApp() != nil || loadSettings().Liveries["my jet"] != "PAL" || !isFile(filepath.Join(listDir(), "Mine.txt")) {
		t.Fatal("app settings")
	}
}
func TestSelfUpdate(t *testing.T) {
	exe := filepath.Join(t.TempDir(), appFile)
	_ = os.WriteFile(exe, []byte("old"), 0o755)
	body := "new app"
	h := sha256.Sum256([]byte(body))
	sum := hex.EncodeToString(h[:])
	var s *httptest.Server
	s = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/f" {
			fmt.Fprint(w, body)
			return
		}
		fmt.Fprintf(w, `{"body":"x\r\nWhat's new: Better maps\r\n","assets":[{"name":"SkySlate.exe","digest":"sha256:%s","size":7,"browser_download_url":"%s/f"}]}`, sum, s.URL)
	}))
	defer s.Close()
	releaseURL = s.URL
	good := sum
	sum = strings.Repeat("0", 64)
	up := func() (string, bool, error) {
		r, e := getRelease()
		if e != nil {
			t.Fatal(e)
		}
		return fetchUpdate(r, exe)
	}
	if _, _, e := up(); e == nil || fileSum(exe) == good {
		t.Fatal("a wrong download was accepted")
	}
	sum = good
	n, ch, e := up()
	if e != nil || !ch || n != "Better maps" || fileSum(exe) != good {
		t.Fatal(n, ch, e)
	}
	if _, ch, e = up(); ch || e != nil {
		t.Fatal("updated twice")
	}
}

/* the DC-6: made-up stand-ins for PMDG's files, with only the parts that get changed */
func dc6Tree(t *testing.T, com string) {
	c := `<?xml version="1.0"?><ModelInfo><Behaviors>` + "\n"
	add := func(id, body string) {
		c += "\t\t<Component ID=\"" + id + "\" Node=\"" + id + "\">\n" + body + "\n\t\t</Component>\r\n"
	}
	add("tablet_ramp", "(L:TabletOnOff, bool) (L:TabletMode, number) 0 == and if{ 1 }")
	for n, m := range map[string]int{"tablet_fuel": 1, "tablet_afe": 2, "tablet_maint": 3, "tablet_engine": 5} {
		add(n, fmt.Sprintf("(L:TabletPower, bool) (L:TabletMode, number) %d == and if{ 1 }", m))
	}
	add("tablet_real", "(L:TabletPower, bool) (L:TabletMode, number) 4 == and if{ 1 }<FAILURE>(L:TabletPower, bool)</FAILURE>")
	add("tablet_power", "0 (&gt;L:TabletMode, number)")
	for _, n := range []string{"tbl_087_a", "tbl_088_a", "tbl_089_a", "tbl_090_a", "tbl_091_a", "tbl_092_a", "sbi_001_a", "sbi_002_a", "sbi_003_a", "sbi_004_a", "sbi_005_a", "sbi_006_a", "tbl_095_a", "tbl_096_a", "tbl_097_a", "tbl_autobright", "tbl_brightness"} {
		add(n, "<X/>")
	}
	c += "</Behaviors></ModelInfo>"
	ext := "<ModelInfo><Behaviors>\n<Include ModelBehaviorFile=\"ASOBO_EX1\\ExteriorDefs.xml\"/>\n\t</Behaviors>\n</ModelInfo>"
	for _, v := range []string{"DC-6A", "DC-6B"} {
		for _, f := range dc6Files(v) {
			b := c
			if strings.HasSuffix(f, ".cfg") {
				l := strings.ToLower(v[4:])
				b = "gauge00=dc6" + l + "!pmdg_dc6" + l + "_q,  0,0,2048,1502"
			} else if strings.Contains(f, "Exterior") {
				b = ext
			}
			p := fold(filepath.Join(com, "pmdg-aircraft-dc6"), dc6Dir+"/"+f)
			_ = os.MkdirAll(filepath.Dir(p), 0o755)
			_ = os.WriteFile(p, []byte(b), 0o644)
		}
	}
}
func TestDC6(t *testing.T) {
	com := tree(t)
	if f := family("dc6"); len(f.Variants) != 0 || f.Status != "none" {
		t.Fatal(f)
	}
	dc6Tree(t, com)
	old := filepath.Join(com, "ridgeback-dc6-efb")
	_ = os.MkdirAll(fold(old, dc6Dir+"/Function_Interior_DC6A/panel"), 0o755)
	_ = os.WriteFile(fold(old, dc6Dir+"/Function_Interior_DC6A/panel/panel.cfg"), []byte("x"), 0o644)
	if f := family("dc6"); len(f.Variants) != 2 || len(f.Olds) != 1 || len(f.Others) != 0 {
		t.Fatal(f)
	}
	if n, e := install("dc6", false); e != nil || len(n) != 0 {
		t.Fatal(e, n)
	}
	if f := family("dc6"); f.Status != "ok" || f.Version != tablet("dc6").Version || f.Apply {
		t.Fatal(f)
	}
	if exists(old) || !isDir(filepath.Join(packages(), "SkySlate old add-ons", "ridgeback-dc6-efb")) {
		t.Fatal("the old add-on was not set aside")
	}
	rd := func(f string) string {
		b, _ := os.ReadFile(fold(filepath.Join(com, "skyslate-dc6"), f))
		return string(b)
	}
	if !strings.Contains(rd(dc6Dir+"/Function_Interior_DC6B/panel/panel.cfg"), "htmlgauge00=SkySlateDC6/dc6.html") || strings.Contains(rd(dc6Dir+"/Function_Interior_DC6A/model/DC-6A_Cockpit_Behavior.xml"), "sbi_001_a") || !strings.Contains(rd(dc6Dir+"/Function_Exterior_DC6BP/model/DC-6BP_Exterior_Behavior.xml"), "DC6_RS_SMOKE_ENG4") || rd(instr+"/SkySlateDC6/dc6.js") == "" {
		t.Fatal("package")
	}
	/* PMDG updates the cockpit: noticed, and a change SkySlate doesn't know stops it before anything is written */
	p := fold(filepath.Join(com, "pmdg-aircraft-dc6"), dc6Dir+"/Function_Interior_DC6A/model/DC-6A_Cockpit_Behavior.xml")
	b, _ := os.ReadFile(p)
	_ = os.WriteFile(p, []byte(strings.Replace(string(b), "tablet_real", "tablet_new", 2)), 0o644)
	if f := family("dc6"); f.Status != "update" {
		t.Fatal(f.Status)
	}
	if _, e := install("dc6", false); e == nil || rd("skyslate.json") == "" {
		t.Fatal("a changed cockpit was accepted")
	}
	if e := uninstall("dc6"); e != nil || exists(filepath.Join(com, "skyslate-dc6")) {
		t.Fatal(e)
	}
}

/* against the real files, where they are at hand: set DC6_FILES to PMDG's folder and DC6_WANT to a known good copy */
func TestDC6Real(t *testing.T) {
	src, want := os.Getenv("DC6_FILES"), os.Getenv("DC6_WANT")
	if src == "" {
		t.Skip("no PMDG files here")
	}
	smoke, _ := os.ReadFile("../dc6/smoke.xml")
	for _, v := range []string{"DC-6A", "DC-6B"} {
		for _, f := range dc6Files(v) {
			b, e := os.ReadFile(fold(src, f))
			if e != nil {
				t.Fatal(e)
			}
			o, _, e := dc6Patch(f, b, smoke)
			if e != nil {
				t.Fatal(f, e)
			}
			w, _ := os.ReadFile(fold(want, f))
			n := func(x []byte) string {
				return strings.Join(strings.Fields(strings.ReplaceAll(string(x), "DC6EFB/dc6efb.html", "SkySlateDC6/dc6.html")), " ")
			}
			if n(o) != n(w) {
				t.Error(f, "differs", len(n(o)), len(n(w)))
			}
		}
	}
}
