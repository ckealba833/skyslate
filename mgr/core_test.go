package main

import (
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
	if e := setPackages(filepath.Join(root, "Files", "Community")); e != nil {
		t.Fatal(e)
	}
	return filepath.Join(root, "Files", "Community")
}
func TestInstallIsSeparateAndReversible(t *testing.T) {
	com := tree(t)
	if _, e := install("777"); e != nil {
		t.Fatal(e)
	}
	if s := family("777").Status; s != "ok" {
		t.Fatal(s)
	}
	if isDir(filepath.Join(com, "skyslate-737")) {
		t.Fatal("737 was touched")
	}
	if _, e := install("737"); e != nil {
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
	_, e := install("777")
	must(e)
	must(setHome(lib))
	want("moved to library", false, lib)
	if !same(linkTo(on), in) {
		t.Fatal("no link", linkTo(on))
	}
	/* a reinstall keeps the link, and a switched off tablet stays off */
	_, e = install("777")
	must(e)
	want("reinstalled", false, lib)
	must(os.Remove(on))
	libAt = time.Time{}
	want("switched off", true, lib)
	_, e = install("777")
	must(e)
	want("updated while off", true, lib)
	/* sorted into another library folder with MSFS Addon Manager */
	must(os.Rename(in, ac))
	libAt = time.Time{}
	must(switchOn("777", ac))
	want("sorted", false, filepath.Join(lib, "Aircraft"))
	_, e = install("777")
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
	if _, e = install("777"); e == nil {
		t.Fatal("foreign folder replaced")
	}
	must(os.Remove(in))
	must(os.Mkdir(on, 0o755))
	if _, e = install("777"); e == nil || exists(in) {
		t.Fatal("half an install was left behind")
	}
	if setHome(filepath.Join(com, "pmdg-aircraft-738")) == nil || setHome("relative") == nil {
		t.Fatal("bad folder accepted")
	}
}
func TestTabletUpdateIsOffered(t *testing.T) {
	com := tree(t)
	if _, e := install("777"); e != nil {
		t.Fatal(e)
	}
	p := filepath.Join(com, "skyslate-777", "skyslate.json")
	b, _ := os.ReadFile(p)
	_ = os.WriteFile(p, []byte(strings.Replace(string(b), coreStamp(), "older", 1)), 0o644)
	if f := family("777"); !f.New {
		t.Fatal(f.Status)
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
	if _, _, e := fetchUpdate(exe); e == nil || fileSum(exe) == good {
		t.Fatal("a wrong download was accepted")
	}
	sum = good
	n, ch, e := fetchUpdate(exe)
	if e != nil || !ch || n != "Better maps" || fileSum(exe) != good {
		t.Fatal(n, ch, e)
	}
	if _, ch, e = fetchUpdate(exe); ch || e != nil {
		t.Fatal("updated twice")
	}
}
