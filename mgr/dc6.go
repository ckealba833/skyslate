package main

/* The PMDG DC-6. Its tablet is part of the cockpit model, so SkySlate makes changed copies of seven of
   PMDG's own files from the user's PC: two panels, two cockpits and three exteriors (for the engine smoke).
   Nothing of PMDG's is shipped, and PMDG's folder is only read. */

import (
	"bytes"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

const dc6Dir = "SimObjects/Airplanes/PMDG DC-6/attachments/pmdg"

/* add-ons that SkySlate takes the place of on the DC-6 */
var dc6Old = map[string]string{
	"ridgeback-dc6-efb": "DC-6 EFB",
	"dc6-efb-test":      "DC-6 EFB test",
	"pmdg-aircraft-dc6-realistic-engine-smoke": "Realistic engine smoke",
}

func dc6Files(v string) []string {
	if v == "DC-6A" {
		return []string{"Function_Interior_DC6A/panel/panel.cfg", "Function_Interior_DC6A/model/DC-6A_Cockpit_Behavior.xml", "Function_Exterior_DC6A/model/DC-6A_Exterior_Behavior.xml"}
	}
	return []string{"Function_Interior_DC6B/panel/panel.cfg", "Function_Interior_DC6B/model/DC-6B_Cockpit_Behavior.xml", "Function_Exterior_DC6B/model/DC-6B_Exterior_Behavior.xml", "Function_Exterior_DC6BP/model/DC-6BP_Exterior_Behavior.xml"}
}
func isFile(p string) bool { s, e := os.Stat(p); return e == nil && !s.IsDir() }

func scanDC6() (vs []Variant, others []string) {
	pkgs, on := allPackages()
	for i, dir := range pkgs {
		pkg := strings.ToLower(filepath.Base(dir))
		if t := linkTo(dir); t != "" {
			pkg = strings.ToLower(filepath.Base(t))
		}
		root := fold(dir, dc6Dir)
		if !isDir(root) || markerAt(dir, "dc6") != nil {
			continue
		}
		if pkg == "pmdg-aircraft-dc6" {
			if len(vs) > 0 {
				continue
			}
			for _, v := range []string{"DC-6A", "DC-6B"} {
				if isFile(fold(root, dc6Files(v)[1])) {
					vs = append(vs, Variant{v, filepath.Base(dir), root, manifestVersion(dir)})
				}
			}
			continue
		}
		if dc6Old[pkg] != "" || i >= on {
			continue
		}
		for _, f := range append(dc6Files("DC-6A"), dc6Files("DC-6B")...) {
			if isFile(fold(root, f)) {
				others = append(others, filepath.Base(dir))
				break
			}
		}
	}
	return
}

/* older add-ons of the same kind that are in Community now */
func dc6Olds() (o []string) {
	com := community()
	for _, n := range subdirs(com) {
		k := strings.ToLower(n)
		if t := linkTo(filepath.Join(com, n)); t != "" {
			k = strings.ToLower(filepath.Base(t))
		}
		if dc6Old[k] != "" {
			o = append(o, n)
		}
	}
	return
}

/* Take them out of Community. A link is only removed. A real folder is moved aside, never deleted */
func dc6Retire() (notes []string) {
	com := community()
	for _, n := range dc6Olds() {
		p := filepath.Join(com, n)
		if linkTo(p) != "" {
			if e := os.Remove(p); e != nil {
				notes = append(notes, n+" is still in Community. Take it out yourself, because only one can be active")
			}
			continue
		}
		keep := filepath.Join(packages(), "SkySlate old add-ons")
		to := filepath.Join(keep, n)
		for i := 2; exists(to); i++ {
			to = filepath.Join(keep, fmt.Sprintf("%s %d", n, i))
		}
		if e := os.MkdirAll(keep, 0o755); e == nil {
			e = os.Rename(p, to)
			if e == nil {
				continue
			}
		}
		notes = append(notes, n+" is still in Community. Take it out yourself, because only one can be active")
	}
	return
}

func swapOnce(s, a, b, what string) (string, error) {
	if strings.Count(s, a) != 1 {
		return "", errors.New("PMDG changed " + what + ", so SkySlate needs an update first")
	}
	return strings.Replace(s, a, b, 1), nil
}

/* one changed copy. fatal is false for a file SkySlate can do without */
func dc6Patch(f string, src []byte) (out []byte, fatal bool, err error) {
	s := string(src)
	switch {
	case strings.HasSuffix(f, "panel.cfg"):
		l := "a"
		if strings.Contains(f, "DC6B") {
			l = "b"
		}
		s, err = swapOnce(s, "gauge00=dc6"+l+"!pmdg_dc6"+l+"_q,  0,0,2048,1502", "htmlgauge00=SkySlateDC6/dc6.html, 0,0,2048,1502", "the tablet's screen")
		return []byte(s), true, err
	case strings.Contains(f, "_Cockpit_"):
		s, err = dc6Cockpit(s)
		return []byte(s), true, err
	}
	smoke, _ := assets.ReadFile("assets/dc6/smoke.xml")
	inc := "<Include ModelBehaviorFile=\"ASOBO_EX1\\ExteriorDefs.xml\"/>"
	if s, err = swapOnce(s, inc, inc+"\n\t\t<Include ModelBehaviorFile=\"ASOBO_EX1\\Common\\Exterior\\Templates\\VFX.xml\"/>", "the outside of the aircraft"); err != nil {
		return nil, false, err
	}
	i := strings.LastIndex(s, "</Behaviors>")
	if i < 0 {
		return nil, false, errors.New("PMDG changed the outside of the aircraft")
	}
	i = strings.LastIndex(s[:i], "\n") + 1
	s = s[:i] + string(smoke) + s[i:]
	return []byte(s), false, wellFormed(s)
}

func dc6Cockpit(s string) (string, error) {
	const ours = "(L:DC6EFB_PMDG, bool) !"
	var err error
	vis := func(node, a, b string) {
		if err != nil {
			return
		}
		what := "the tablet part " + node
		i := strings.Index(s, `<Component ID="`+node+`"`)
		if i < 0 {
			err = errors.New("PMDG changed " + what + ", so SkySlate needs an update first")
			return
		}
		n := strings.Index(s[i:], "</Component>")
		if n < 0 {
			n = len(s) - i
		}
		var m string
		if m, err = swapOnce(s[i:i+n], a, b, what); err == nil {
			s = s[:i] + m + s[i+n:]
		}
	}
	vis("tablet_ramp", "(L:TabletOnOff, bool) (L:TabletMode, number) 0 == and if{", "(L:TabletOnOff, bool) (L:DC6EFB_PMDG, bool) and (L:TabletMode, number) 0 == and if{")
	for _, x := range []struct {
		n string
		m int
	}{{"tablet_fuel", 1}, {"tablet_afe", 2}, {"tablet_maint", 3}, {"tablet_engine", 5}} {
		a := fmt.Sprintf("(L:TabletPower, bool) (L:TabletMode, number) %d == and ", x.m)
		vis(x.n, a+"if{", a+"(L:DC6EFB_PMDG, bool) and if{")
	}
	vis("tablet_real", "(L:TabletPower, bool) (L:TabletMode, number) 4 == and if{", "1 (&gt;L:DC6EFB_LINK, bool) (L:TabletOnOff, bool) "+ours+" and if{")
	vis("tablet_real", "<FAILURE>(L:TabletPower, bool)</FAILURE>", "<FAILURE>(L:TabletOnOff, bool)</FAILURE>")
	vis("tablet_power", "0 (&gt;L:TabletMode, number)", "0 (&gt;L:TabletMode, number)\n\t\t\t\t\t\t\t0 (&gt;L:DC6EFB_PMDG, bool)")
	if err != nil {
		return "", err
	}
	off := []string{"tbl_095_a", "tbl_096_a", "tbl_097_a", "tbl_autobright", "tbl_brightness"}
	for i := 87; i <= 92; i++ {
		off = append(off, fmt.Sprintf("tbl_%03d_a", i))
	}
	for i := 1; i <= 6; i++ {
		off = append(off, fmt.Sprintf("sbi_%03d_a", i))
	}
	for _, c := range off {
		re := regexp.MustCompile(`[ \t]*<Component ID="` + c + `" Node="` + c + `">[\s\S]*?</Component>\r?\n`)
		if len(re.FindAllStringIndex(s, 2)) != 1 {
			return "", errors.New("PMDG changed the tablet button " + c + ", so SkySlate needs an update first")
		}
		s = re.ReplaceAllLiteralString(s, "")
	}
	return s, wellFormed(s)
}
func wellFormed(s string) error {
	d := xml.NewDecoder(strings.NewReader(strings.TrimPrefix(s, "\ufeff")))
	d.CharsetReader = func(_ string, r io.Reader) (io.Reader, error) { return r, nil }
	for {
		if _, e := d.Token(); e == io.EOF {
			return nil
		} else if e != nil {
			return errors.New("PMDG changed the aircraft's files, so SkySlate needs an update first")
		}
	}
}

/* everything in the DC-6 package except the lists */
func dc6Build(vs []Variant, files map[string][]byte, mk *Marker) (notes []string, err error) {
	smoke := true
	for _, v := range vs {
		for _, f := range dc6Files(v.Name) {
			src, e := os.ReadFile(fold(v.Dir, f))
			if os.IsNotExist(e) {
				continue
			} else if e != nil {
				return nil, e
			}
			mk.Loaders[v.Name+"/"+f] = hash(src)
			out, fatal, e := dc6Patch(f, src)
			if e != nil && fatal {
				return nil, fmt.Errorf("%s: %w", v.Name, e)
			} else if e != nil {
				smoke = false
				continue
			}
			files[dc6Dir+"/"+f] = out
		}
	}
	if !smoke {
		notes = append(notes, "PMDG changed the outside of the aircraft, so the engine smoke is left out until SkySlate is updated")
	}
	base := instr + "/SkySlateDC6"
	var walk func(d string)
	walk = func(d string) {
		es, _ := assets.ReadDir(d)
		for _, e := range es {
			p := d + "/" + e.Name()
			if e.IsDir() {
				walk(p)
			} else if e.Name() != "smoke.xml" {
				b, _ := assets.ReadFile(p)
				files[base+strings.TrimPrefix(p, "assets/dc6")] = b
			}
		}
	}
	walk("assets/dc6")
	return notes, nil
}
func dirStamp(b *bytes.Buffer, d string) {
	es, _ := assets.ReadDir(d)
	for _, e := range es {
		if e.IsDir() {
			dirStamp(b, d+"/"+e.Name())
			continue
		}
		x, _ := assets.ReadFile(d + "/" + e.Name())
		fmt.Fprintln(b, d, e.Name(), hash(x))
	}
}
