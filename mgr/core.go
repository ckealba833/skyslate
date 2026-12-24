package main

import (
	"bytes"
	"crypto/sha256"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"image"
	"image/jpeg"
	_ "image/png"
	"math"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"time"
	"unicode/utf16"
)

const version = "4.6.0"
const appName = "SkySlate EFB"

/* every aircraft SkySlate can go on, in the order they are shown */
var families = []string{"777", "737", "dc6"}

func label(fam string) string {
	if fam == "dc6" {
		return "DC-6"
	}
	return fam
}

//go:embed assets ui.html
var assets embed.FS

const instr = "html_ui/Pages/VCockpit/Instruments"

type Variant struct {
	Name, Pkg, Dir string
	Version        string
}
type Marker struct {
	App     string            `json:"app"`
	Version string            `json:"version"`
	Family  string            `json:"family"`
	Loaders map[string]string `json:"loaders"` // variant/file -> hash of PMDG's loader when installed
	Files   map[string]string `json:"files"`   // our files -> hash
	User    string            `json:"user"`    // hash of wallpapers, checklists and liveries
}
type Settings struct {
	Packages string            `json:"packages"`
	Liveries map[string]string `json:"liveries"`
	NoUpdate bool              `json:"noUpdate"`
	Dir      string            `json:"installDir"` // "" = Community
	Real     bool              `json:"realTablet"`
	Key      string            `json:"cockpitKey,omitempty"`
	Token    string            `json:"realTabletKey,omitempty"`
	Welcomed bool              `json:"welcomed,omitempty"` // the first questions were answered
	SimBrief string            `json:"simbrief,omitempty"`
	Weight   string            `json:"weight,omitempty"` // kg, lb, or "" = as it is on each tablet
}

/* ---------- places ---------- */
func dataDir() string {
	if d := os.Getenv("SKYSLATE_DATA"); d != "" {
		return d
	}
	h, _ := os.UserHomeDir()
	d := filepath.Join(h, "Documents")
	if _, e := os.Stat(d); e != nil {
		d = h
	}
	return filepath.Join(d, "SkySlate")
}
func airDir() string  { return filepath.Join(dataDir(), "Wallpapers", "Airline") }
func custDir() string { return filepath.Join(dataDir(), "Wallpapers", "Custom") }
func listDir() string { return filepath.Join(dataDir(), "Checklists") }
func docDir() string  { return filepath.Join(dataDir(), "Documents") }

const wallHelp = "Airline folder: name each picture with the airline's ICAO code, like PAL.jpg or PAL.png.\r\nIt shows by itself on aircraft with that airline's livery.\r\n\r\nPAL_RETRO.jpg: a picture for one special livery. Choose that livery in the SkySlate app, Airline codes.\r\n\r\nCustom folder: any picture. Choose it on the tablet in Settings, Wallpaper.\r\n\r\nAfter adding pictures, open the SkySlate app and click Apply, then start MSFS.\r\n"
const listHelp = "AIRCRAFT: 777\r\nNAME: My checklist\r\n# Lines that start with # are ignored. AIRCRAFT can be 737, 777, 737-800, 777-300ER or ALL.\r\n\r\n[Before start]\r\nParking brake | Set | @brake\r\nBeacon | ON | @beacon\r\nDoors | Closed\r\n\r\n[After landing]\r\nFlaps | UP | @flaps_up\r\n\r\n# For non-normal checklists, add a line TYPE: NON-NORMAL below NAME. They get their own page on the tablet.\r\n# There, a line without | is a heading, such as: If the light stays on. Start a warning with !\r\n# The part after the second line ticks the item by itself. You can leave it out.\r\n# Available: @brake @brake_off @beacon @beacon_off @strobe @landing_lights @landing_lights_off @taxi_light\r\n# @flaps @flaps_up @gear_down @gear_up @engines @engines_off @spoilers_armed @seatbelts @trim @fuel\r\n"

func setup() error {
	for _, d := range []string{airDir(), custDir(), listDir(), docDir()} {
		if e := os.MkdirAll(d, 0o755); e != nil {
			return e
		}
	}
	for p, t := range map[string]string{filepath.Join(dataDir(), "Wallpapers", "How to name pictures.txt"): wallHelp, filepath.Join(listDir(), "Example checklist.txt.sample"): listHelp} {
		if _, e := os.Stat(p); e != nil {
			_ = os.WriteFile(p, []byte(t), 0o644)
		}
	}
	return nil
}
func loadSettings() Settings {
	s := Settings{Liveries: map[string]string{}}
	if b, e := os.ReadFile(filepath.Join(dataDir(), "settings.json")); e == nil {
		_ = json.Unmarshal(b, &s)
	}
	if s.Liveries == nil {
		s.Liveries = map[string]string{}
	}
	return s
}
func saveSettings(s Settings) error {
	b, _ := json.MarshalIndent(s, "", "  ")
	return os.WriteFile(filepath.Join(dataDir(), "settings.json"), b, 0o644)
}

func isDir(p string) bool { s, e := os.Stat(p); return e == nil && s.IsDir() }

var optRe = regexp.MustCompile(`(?m)^\s*InstalledPackagesPath\s+"([^"]+)"`)

/* where MSFS 2024 keeps its packages, from the sim's own settings file */
func detectPackages() string {
	for _, d := range simDirs() {
		if b, e := os.ReadFile(filepath.Join(d, "UserCfg.opt")); e == nil {
			if m := optRe.FindStringSubmatch(decode(b)); m != nil && isDir(filepath.Join(m[1], "Community")) {
				return m[1]
			}
		}
	}
	return ""
}
func packages() string {
	s := loadSettings()
	if s.Packages != "" && isDir(filepath.Join(s.Packages, "Community")) {
		return s.Packages
	}
	return detectPackages()
}

/* accept the packages folder, or the Community folder itself */
func setPackages(p string) error {
	p = filepath.Clean(strings.Trim(strings.TrimSpace(p), `"`))
	if strings.EqualFold(filepath.Base(p), "Community") {
		p = filepath.Dir(p)
	}
	if !filepath.IsAbs(p) || !isDir(filepath.Join(p, "Community")) {
		return errors.New("That folder has no Community folder inside it. Choose the folder that contains Community.")
	}
	s := loadSettings()
	s.Packages = p
	return saveSettings(s)
}
func community() string { return filepath.Join(packages(), "Community") }

/* ---------- aircraft ---------- */
var famRe = regexp.MustCompile(`^pmdg-(737|777)[\w-]*$`)

func subdirs(d string) []string {
	es, _ := os.ReadDir(d)
	var o []string
	for _, e := range es {
		if isDir(filepath.Join(d, e.Name())) {
			o = append(o, e.Name())
		}
	}
	return o
}
func fold(d, name string) string { return filepath.Join(d, filepath.FromSlash(name)) }

/* every PMDG tablet of one family, plus any other add-on that replaces it */
func scan(fam string) (vs []Variant, others []string) {
	if fam == "dc6" {
		return scanDC6()
	}
	seen := map[string]bool{}
	pkgs, on := allPackages()
	for i, dir := range pkgs {
		pkg := filepath.Base(dir)
		root := fold(dir, instr+"/PMDGTablet")
		if !isDir(root) || markerAt(dir, "737") != nil || markerAt(dir, "777") != nil {
			continue
		}
		own := strings.HasPrefix(strings.ToLower(pkg), "pmdg-")
		for _, v := range subdirs(root) {
			m := famRe.FindStringSubmatch(strings.ToLower(v))
			if m == nil || m[1] != fam {
				continue
			}
			d := filepath.Join(root, v)
			if _, e := os.Stat(filepath.Join(d, "PMDGTabletCA.html")); e != nil {
				continue
			}
			if !own {
				if i < on && !seen["!"+pkg] {
					seen["!"+pkg] = true
					others = append(others, pkg)
				}
				continue
			}
			if _, e := os.Stat(filepath.Join(d, "PMDGTablet.js")); e != nil || seen[v] {
				continue
			}
			seen[v] = true
			vs = append(vs, Variant{v, pkg, d, manifestVersion(dir)})
		}
	}
	sort.Slice(vs, func(i, j int) bool { return vs[i].Name < vs[j].Name })
	return
}

func manifestVersion(dir string) string {
	var mf struct {
		V string `json:"package_version"`
	}
	b, _ := os.ReadFile(filepath.Join(dir, "manifest.json"))
	_ = json.Unmarshal(noBOM(b), &mf)
	return mf.V
}

/* PMDG's files that a tablet is made from */
func loaders(fam, variant string) []string {
	if fam == "dc6" {
		return dc6Files(variant)
	}
	return []string{"PMDGTabletCA.html", "PMDGTabletFO.html"}
}
func pkgName(fam string) string { return "skyslate-" + fam }
func noBOM(b []byte) []byte     { return bytes.TrimPrefix(b, []byte("\xef\xbb\xbf")) }
func hash(b []byte) string      { h := sha256.Sum256(b); return hex.EncodeToString(h[:12]) }
func decode(b []byte) string {
	if len(b) > 1 && (b[0] == 0xff && b[1] == 0xfe) {
		u := make([]uint16, 0, len(b)/2)
		for i := 2; i+1 < len(b); i += 2 {
			u = append(u, uint16(b[i])|uint16(b[i+1])<<8)
		}
		return string(utf16.Decode(u))
	}
	return string(noBOM(b))
}

var tabletLine = regexp.MustCompile(`(?i)[ \t]*<script[^>]*import-script="[^"]*/PMDGTablet\.js"[^>]*>\s*</script>`)

/* PMDG's own loader plus one line that starts SkySlate after it */
func patch(src []byte, fam string) ([]byte, error) {
	loc := tabletLine.FindAllIndex(src, -1)
	if len(loc) != 1 {
		return nil, errors.New("PMDG changed how its tablet starts, so SkySlate needs an update for this version")
	}
	if bytes.Contains(bytes.ToLower(src), []byte("skyslate")) || bytes.Contains(src, []byte("pmdg-efb-mods.js")) {
		return nil, errors.New("PMDG's own tablet file was changed by another add-on. Remove that add-on or reinstall the aircraft first")
	}
	e := loc[0][1]
	add := "\n<script type=\"text/html\" import-script=\"/Pages/VCockpit/Instruments/SkySlate" + fam + "/skyslate.js\"></script>\n"
	out := append([]byte{}, src[:e]...)
	out = append(out, add...)
	return append(out, src[e:]...), nil
}

/* ---------- documents: each one is a folder of page pictures, or a text file ---------- */
type Doc struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Pages int    `json:"pages,omitempty"`
	Text  string `json:"text,omitempty"`
	path  string
}

func pageName(i int) string { return fmt.Sprintf("%03d.jpg", i) }
func documents() []Doc {
	o := []Doc{}
	es, _ := os.ReadDir(docDir())
	for _, e := range es {
		p := filepath.Join(docDir(), e.Name())
		if e.IsDir() {
			var d Doc
			b, er := os.ReadFile(filepath.Join(p, "doc.json")) // written last, so half-made documents are skipped
			if er != nil || json.Unmarshal(b, &d) != nil || d.Pages < 1 || d.Pages > 999 {
				continue
			}
			d.ID, d.path, d.Text = "d"+hash([]byte(e.Name()))[:12], p, ""
			o = append(o, d)
		} else if strings.EqualFold(filepath.Ext(e.Name()), ".txt") {
			if b, er := os.ReadFile(p); er == nil && len(b) < 1<<20 {
				o = append(o, Doc{ID: "d" + hash([]byte(e.Name()))[:12], Name: strings.TrimSuffix(e.Name(), filepath.Ext(e.Name())), Text: decode(b), path: p})
			}
		}
	}
	return o
}

/* ---------- user pictures, checklists, liveries ---------- */
type Wall struct {
	File    string `json:"file"`
	Name    string `json:"name"`
	Airline string `json:"airline"`
	Hue     int    `json:"hue"`
	src     string
}
type List struct {
	Name string `json:"name"`
	Text string `json:"text"`
}

var airRe = regexp.MustCompile(`^[A-Z0-9]{3}(_[A-Z0-9_-]+)?$`)

func isPic(n string) bool {
	switch strings.ToLower(filepath.Ext(n)) {
	case ".jpg", ".jpeg", ".png":
		return true
	}
	return false
}
func walls() (ok []Wall, bad []string) {
	for i, d := range []string{airDir(), custDir()} {
		es, _ := os.ReadDir(d)
		for _, e := range es {
			if e.IsDir() || !isPic(e.Name()) {
				continue
			}
			n := strings.TrimSuffix(e.Name(), filepath.Ext(e.Name()))
			w := Wall{Name: n, src: filepath.Join(d, e.Name())}
			if i == 0 {
				w.Airline = strings.ToUpper(n)
				if !airRe.MatchString(w.Airline) {
					bad = append(bad, e.Name())
					continue
				}
			}
			ok = append(ok, w)
		}
	}
	return
}
func checklists() (o []List) {
	es, _ := os.ReadDir(listDir())
	for _, e := range es {
		if e.IsDir() || !strings.EqualFold(filepath.Ext(e.Name()), ".txt") {
			continue
		}
		if b, er := os.ReadFile(filepath.Join(listDir(), e.Name())); er == nil && len(b) < 1<<20 {
			o = append(o, List{strings.TrimSuffix(e.Name(), filepath.Ext(e.Name())), decode(b)})
		}
	}
	return
}

/* the SimBrief username and weight unit chosen here, for every tablet. A tablet takes each of them once, so it can still be changed there */
func pilot() []byte {
	s := loadSettings()
	if s.SimBrief == "" && s.Weight == "" {
		return nil
	}
	b, _ := json.Marshal(map[string]string{"sb": s.SimBrief, "wt": s.Weight})
	return []byte("window.SKYSLATE_PILOT=" + ascii(string(b)) + ";\n")
}

/* the user's own files. The DC-6 has only the lines above */
func userStamp(fam string) string {
	var b bytes.Buffer
	b.Write(cockpitLink(fam))
	b.Write(pilot())
	if fam == "dc6" {
		if b.Len() == 0 {
			return ""
		}
		return hash(b.Bytes())
	}
	ws, _ := walls()
	for _, w := range ws {
		if s, e := os.Stat(w.src); e == nil {
			fmt.Fprintln(&b, w.src, s.Size(), s.ModTime().UnixNano())
		}
	}
	for _, l := range checklists() {
		fmt.Fprintln(&b, l.Name, l.Text)
	}
	for _, d := range documents() {
		s, _ := os.Stat(d.path)
		if d.Pages > 0 {
			s, _ = os.Stat(filepath.Join(d.path, "doc.json"))
		}
		if s != nil {
			fmt.Fprintln(&b, d.ID, d.Name, d.Pages, s.Size(), s.ModTime().UnixNano())
		}
	}
	m := livMap()
	k := make([]string, 0, len(m))
	for x := range m {
		k = append(k, x)
	}
	sort.Strings(k)
	for _, x := range k {
		fmt.Fprintln(&b, x, m[x])
	}
	return hash(b.Bytes())
}

/* fit a picture to the tablet and find its main colour */
func picture(p string) ([]byte, int, error) {
	f, e := os.Open(p)
	if e != nil {
		return nil, 0, e
	}
	defer f.Close()
	c, _, e := image.DecodeConfig(f)
	if e != nil || c.Width*c.Height > 120_000_000 {
		return nil, 0, fmt.Errorf("%s could not be read as a picture", filepath.Base(p))
	}
	_, _ = f.Seek(0, 0)
	im, _, e := image.Decode(f)
	if e != nil {
		return nil, 0, fmt.Errorf("%s could not be read as a picture", filepath.Base(p))
	}
	b := im.Bounds()
	w, h := b.Dx(), b.Dy()
	k := math.Min(1, 1440/float64(max(w, h)))
	nw, nh := max(1, int(float64(w)*k+.5)), max(1, int(float64(h)*k+.5))
	out := image.NewRGBA(image.Rect(0, 0, nw, nh))
	var bins [36]float64
	var sx, sy [36]float64
	for y := 0; y < nh; y++ {
		y0, y1 := y*h/nh, max((y+1)*h/nh, y*h/nh+1)
		for x := 0; x < nw; x++ {
			x0, x1 := x*w/nw, max((x+1)*w/nw, x*w/nw+1)
			var r, g, bl, a, n uint64
			for j := y0; j < y1; j++ {
				for i := x0; i < x1; i++ {
					R, G, B, A := im.At(b.Min.X+i, b.Min.Y+j).RGBA()
					r, g, bl, a, n = r+uint64(R), g+uint64(G), bl+uint64(B), a+uint64(A), n+1
				}
			}
			back := (n*65535 - a) / n * 24 / 65535 // see-through parts become dark slate
			R, G, B := uint8(r/n>>8+back), uint8(g/n>>8+back), uint8(bl/n>>8+back)
			o := out.PixOffset(x, y)
			out.Pix[o], out.Pix[o+1], out.Pix[o+2], out.Pix[o+3] = R, G, B, 255
			if (x+y)%7 == 0 {
				hu, sa, v := hsv(R, G, B)
				if wt := sa * sa * v; sa > .15 && v > .12 {
					i := int(hu/10) % 36
					bins[i] += wt
					sx[i] += wt * math.Cos(hu*math.Pi/180)
					sy[i] += wt * math.Sin(hu*math.Pi/180)
				}
			}
		}
	}
	hue, best := 207, 0.0
	for i := range bins {
		l, r := (i+35)%36, (i+1)%36
		if t := bins[l] + bins[i] + bins[r]; t > best {
			best = t
			hue = (int(math.Atan2(sy[l]+sy[i]+sy[r], sx[l]+sx[i]+sx[r])*180/math.Pi) + 360) % 360
		}
	}
	var o bytes.Buffer
	e = jpeg.Encode(&o, out, &jpeg.Options{Quality: 88})
	return o.Bytes(), hue, e
}
func hsv(r, g, b uint8) (h, s, v float64) {
	R, G, B := float64(r)/255, float64(g)/255, float64(b)/255
	mx, mn := math.Max(R, math.Max(G, B)), math.Min(R, math.Min(G, B))
	d := mx - mn
	if mx == 0 || d == 0 {
		return 0, 0, mx
	}
	switch mx {
	case R:
		h = math.Mod((G-B)/d+6, 6)
	case G:
		h = (B-R)/d + 2
	default:
		h = (R-G)/d + 4
	}
	return h * 60, d / mx, mx
}

/* ---------- liveries ---------- */
type Livery struct {
	Name    string   `json:"name"`
	Code    string   `json:"code"`
	Auto    string   `json:"auto"`
	Family  string   `json:"family"`
	Aliases []string `json:"-"`
	hint    string
}

var iniRe = regexp.MustCompile(`(?im)^\s*(name|title|ui_variation|icao_airline|atc_airline|atc_id)\s*=\s*"?([^";\r\n]*)`)
var livCache []Livery
var livAt string

func liveries() []Livery {
	com := community()
	if livCache != nil && livAt == com {
		return livCache
	}
	by := map[string]*Livery{} // one entry per livery folder
	codeRe := regexp.MustCompile(`^[A-Z]{3}$`)
	var walk func(d, fam string, depth int)
	add := func(file, fam string) {
		b, e := os.ReadFile(file)
		if e != nil {
			return
		}
		v := map[string]string{}
		for _, m := range iniRe.FindAllStringSubmatch(decode(b), -1) {
			k := strings.ToLower(m[1])
			if t := strings.TrimSpace(m[2]); v[k] == "" && t != "" {
				v[k] = t
			}
		}
		root := filepath.Dir(file)
		for x := strings.ToLower(filepath.Base(root)); x == "config" || x == "common"; x = strings.ToLower(filepath.Base(root)) {
			root = filepath.Dir(root)
		}
		l := by[root]
		if l == nil {
			l = &Livery{Family: fam, Aliases: []string{strings.ToLower(filepath.Base(root))}}
			by[root] = l
		}
		if v["name"] != "" {
			l.Name = v["name"]
		}
		for _, k := range []string{"ui_variation", "title"} {
			if l.Name == "" {
				l.Name = v[k]
			}
		}
		if c := strings.ToUpper(v["icao_airline"]); codeRe.MatchString(c) {
			l.Auto = c
		}
		for _, k := range []string{"name", "title", "ui_variation"} {
			if v[k] != "" {
				l.Aliases = append(l.Aliases, strings.ToLower(v[k]))
			}
		}
		l.hint += " " + v["atc_airline"]
	}
	walk = func(d, fam string, depth int) {
		if depth > 8 {
			return
		}
		es, _ := os.ReadDir(d)
		for _, e := range es {
			p := filepath.Join(d, e.Name())
			lo := strings.ToLower(e.Name())
			if lo == "livery.cfg" || (lo == "aircraft.cfg" && strings.Contains(strings.ToLower(d), "liver")) {
				add(p, fam)
			} else if !strings.HasPrefix(lo, "texture") && !strings.HasPrefix(lo, "model") && lo != "soundai" && isDir(p) {
				walk(p, fam, depth+1)
			}
		}
	}
	pkgs, _ := allPackages()
	for _, dir := range pkgs {
		pkg := filepath.Base(dir)
		sa := filepath.Join(dir, "SimObjects", "Airplanes")
		for _, ac := range subdirs(sa) {
			t := strings.ToLower(pkg + " " + ac)
			if !strings.Contains(t, "pmdg") {
				continue
			}
			fam := ""
			if strings.Contains(t, "777") || strings.Contains(t, "77") && !strings.Contains(t, "737") {
				fam = "777"
			} else if strings.Contains(t, "73") {
				fam = "737"
			}
			if fam != "" {
				walk(filepath.Join(sa, ac), fam, 0)
			}
		}
	}
	o := []Livery{}
	for _, l := range by {
		if l.Name == "" {
			l.Name = l.Aliases[0]
		}
		if l.Auto == "" {
			l.Auto = guess(strings.Join(l.Aliases, " ") + l.hint)
		}
		o = append(o, *l)
	}
	sort.Slice(o, func(i, j int) bool { return strings.ToLower(o[i].Name) < strings.ToLower(o[j].Name) })
	livCache, livAt = o, com
	return o
}
func liveryList() []Livery {
	s := loadSettings()
	o := append([]Livery{}, liveries()...)
	for i := range o {
		o[i].Code = o[i].Auto
		if c, ok := s.Liveries[strings.ToLower(o[i].Name)]; ok {
			o[i].Code = c
		}
	}
	return o
}
func livMap() map[string]string {
	m := map[string]string{}
	for _, l := range liveryList() {
		if l.Code == "" {
			continue
		}
		for _, a := range append([]string{strings.ToLower(l.Name)}, l.Aliases...) {
			if _, ok := m[a]; !ok {
				m[a] = l.Code
			}
		}
	}
	return m
}

/* ---------- install ---------- */
func filetime(t time.Time) int64 { return t.UnixNano()/100 + 116444736000000000 }

/* everything the package holds, built in memory first so a problem never leaves half an install */
func build(fam, ver string) (map[string][]byte, []string, error) {
	vs, others := scan(fam)
	if len(vs) == 0 {
		return nil, nil, fmt.Errorf("No PMDG %s was found in your MSFS folder", label(fam))
	}
	if len(others) > 0 {
		return nil, nil, fmt.Errorf("%s also replaces the PMDG tablet. Uninstall it first, because only one can be active", strings.Join(others, ", "))
	}
	pl, e := payload(fam, ver)
	if e != nil {
		return nil, nil, e
	}
	files := map[string][]byte{}
	mk := Marker{App: "SkySlate", Version: ver, Family: fam, Loaders: map[string]string{}, Files: map[string]string{}, User: userStamp(fam)}
	if fam == "dc6" {
		notes, e := dc6Build(vs, pl, files, &mk)
		if e != nil {
			return nil, nil, e
		}
		return finish(fam, files, &mk), notes, nil
	}
	for _, v := range vs {
		for _, f := range []string{"PMDGTabletCA.html", "PMDGTabletFO.html"} {
			src, e := os.ReadFile(filepath.Join(v.Dir, f))
			if e != nil {
				if f == "PMDGTabletFO.html" && os.IsNotExist(e) {
					continue
				}
				return nil, nil, e
			}
			out, e := patch(src, fam)
			if e != nil {
				return nil, nil, fmt.Errorf("%s: %w", v.Name, e)
			}
			files[instr+"/PMDGTablet/"+v.Name+"/"+f] = out
			mk.Loaders[v.Name+"/"+f] = hash(src)
		}
	}
	base := instr + "/SkySlate" + fam + "/"
	for p, b := range pl {
		if strings.Contains(p, "/") { // wallpapers, icons and fonts
			files[base+p] = b
		}
	}
	ws, bad := walls()
	var notes []string
	for _, b := range bad {
		notes = append(notes, b+" was skipped. Airline pictures need a name like PAL.jpg")
	}
	use := []Wall{}
	for _, w := range ws {
		b, hue, e := picture(w.src)
		if e != nil {
			notes = append(notes, e.Error())
			continue
		}
		w.File, w.Hue = "w"+hash([]byte(w.src))[:10]+hash(b)[:6]+".jpg", hue
		files[base+"user/"+w.File] = b
		use = append(use, w)
	}
	docs := []Doc{}
	for _, d := range documents() {
		ok := true
		for i := 1; i <= d.Pages; i++ {
			b, e := os.ReadFile(filepath.Join(d.path, pageName(i)))
			if e != nil {
				ok = false
				break
			}
			files[base+"docs/"+d.ID+"/"+pageName(i)] = b
		}
		if !ok {
			notes = append(notes, d.Name+" was skipped, because some pages are missing. Add it again")
			for i := 1; i <= d.Pages; i++ {
				delete(files, base+"docs/"+d.ID+"/"+pageName(i))
			}
			continue
		}
		docs = append(docs, d)
	}
	cl := checklists()
	if cl == nil {
		cl = []List{}
	}
	j := func(v any) string { b, _ := json.Marshal(v); return ascii(string(b)) }
	js := "window.SKYSLATE_CONFIG=" + j(map[string]string{"family": fam, "base": "/Pages/VCockpit/Instruments/SkySlate" + fam}) +
		";\nwindow.SKYSLATE_CHECKLISTS=" + j([]List{{fam, string(pl["checklist.txt"])}}) +
		";\nwindow.SKYSLATE_USER=" + j(map[string]any{"wallpapers": use, "checklists": cl, "liveries": livMap(), "documents": docs}) + ";\n" + string(pilot()) + string(cockpitLink(fam))
	files[base+"skyslate.js"] = append([]byte(js), pl["core.js"]...)
	return finish(fam, files, &mk), notes, nil
}

/* the lists MSFS needs, and our own marker */
func finish(fam string, files map[string][]byte, mk *Marker) map[string][]byte {
	type entry struct {
		Path string `json:"path"`
		Size int    `json:"size"`
		Date int64  `json:"date"`
	}
	var es2 []entry
	total := 0
	now := filetime(time.Now())
	for p, b := range files {
		es2 = append(es2, entry{p, len(b), now})
		mk.Files[p] = hash(b)
		total += len(b)
	}
	sort.Slice(es2, func(i, k int) bool { return es2[i].Path < es2[k].Path })
	pretty := func(v any) []byte { b, _ := json.MarshalIndent(v, "", "  "); return b }
	files["layout.json"] = pretty(map[string]any{"content": es2})
	/* an empty order hint sorts after PMDG's own, so this loader is the one the sim uses. The DC-6 has model files, which use MSFS's own hint for changes to an aircraft */
	hint, game, compat := "", "1.2.7", "2.6.0.17"
	if fam == "dc6" {
		hint, game, compat = "CUSTOM_SIMOBJECTS_PATCH", "1.7.27", "7.26.0.214"
	}
	files["manifest.json"] = []byte(fmt.Sprintf(`{
  "dependencies": [],
  "content_type": "AIRCRAFT",
  "title": "SkySlate EFB for PMDG %s",
  "manufacturer": "",
  "creator": "Ridgeback",
  "package_version": "%s",
  "minimum_game_version": "%s",
  "minimum_compatibility_version": "%s",
  "export_type": "Community",
  "builder": "Microsoft Flight Simulator 2024",
  "package_order_hint": "%s",
  "release_notes": {
    "neutral": {
      "LastUpdate": "",
      "OlderHistory": ""
    }
  },
  "total_package_size": "%020d"
}`, label(fam), mk.Version, game, compat, hint, total))
	files["skyslate.json"] = pretty(mk)
	return files
}
func ascii(s string) string {
	var b strings.Builder
	for _, r := range s {
		if r < 128 {
			b.WriteRune(r)
		} else {
			for _, u := range utf16.Encode([]rune{r}) {
				fmt.Fprintf(&b, "\\u%04x", u)
			}
		}
	}
	return b.String()
}

type Family struct {
	Family   string    `json:"family"`
	Variants []Variant `json:"variants"`
	Others   []string  `json:"others"`
	Status   string    `json:"status"`
	Detail   string    `json:"detail"`
	Version  string    `json:"version"`
	Apply    bool      `json:"apply"`
	Off      bool      `json:"off"` // installed, but not in Community right now
	Dir      string    `json:"dir"` // the folder it is installed in
	Label    string    `json:"label"`
	Latest   string    `json:"latest"`
	News     []News    `json:"news"`
	Olds     []string  `json:"olds"`    // older add-ons this one replaces
	NeedApp  bool      `json:"needApp"` // the newest tablet needs a newer version of this app
	Size     int64     `json:"size"`    // what the next click downloads, 0 = already here
}

func family(fam string) Family {
	vs, others := scan(fam)
	t := tablet(fam)
	f := Family{Family: fam, Variants: vs, Others: others, Status: "none", Label: label(fam), Latest: t.Version, News: t.News, NeedApp: compare(version, t.App) < 0}
	if t.Version != "" && !kept(fam, t.Version) {
		f.Size = t.Size
	}
	if fam == "dc6" {
		for _, n := range dc6Olds() {
			f.Olds = append(f.Olds, n)
		}
	}
	dst, link := locate(fam)
	if dst == "" {
		return f
	}
	m := markerAt(dst, fam)
	if m == nil {
		return f
	}
	f.Version, f.Dir, f.Off = m.Version, filepath.Dir(dst), !isOn(dst, link)
	for p, h := range m.Files {
		if b, e := os.ReadFile(filepath.Join(dst, filepath.FromSlash(p))); e != nil || hash(b) != h {
			f.Status, f.Detail = "damaged", "Some SkySlate files are missing or changed"
			return f
		}
	}
	have := map[string]bool{}
	for _, v := range vs {
		for _, n := range loaders(fam, v.Name) {
			b, e := os.ReadFile(fold(v.Dir, n))
			if e != nil {
				continue
			}
			k := v.Name + "/" + n
			have[k] = true
			if m.Loaders[k] == "" {
				f.Status, f.Detail = "update", "The "+strings.TrimPrefix(v.Name, "pmdg-")+" was added since SkySlate was installed"
				return f
			} else if m.Loaders[k] != hash(b) {
				f.Status, f.Detail = "update", "PMDG updated the "+strings.TrimPrefix(v.Name, "pmdg-")+", so SkySlate has to be put on again"
				return f
			}
		}
	}
	for k := range m.Loaders {
		if !have[k] {
			f.Status, f.Detail = "update", "The "+strings.TrimPrefix(strings.Split(k, "/")[0], "pmdg-")+" is no longer installed"
			return f
		}
	}
	if t.Version != "" && compare(m.Version, t.Version) < 0 {
		f.Status = "new" // files the user changed go on with the update
		return f
	}
	f.Status, f.Apply = "ok", m.User != userStamp(fam)
	return f
}
