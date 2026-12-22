package main

/* Where the SkySlate packages live: straight in Community, or in a folder the user picks
   (such as an MSFS Addon Manager library) with a link in Community that switches it on. */

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"
)

func same(a, b string) bool { return strings.EqualFold(filepath.Clean(a), filepath.Clean(b)) }
func inside(p, dir string) bool {
	return strings.HasPrefix(strings.ToLower(filepath.Clean(p)), strings.ToLower(filepath.Clean(dir)+string(filepath.Separator)))
}
func exists(p string) bool { _, e := os.Lstat(p); return e == nil }

/* the folder a link points to, or "" for a real folder */
func linkTo(p string) string {
	t, e := os.Readlink(p)
	if e != nil {
		return ""
	}
	t = strings.TrimPrefix(t, `\\?\`)
	if !filepath.IsAbs(t) {
		t = filepath.Join(filepath.Dir(p), t)
	}
	return filepath.Clean(t)
}

/* library folders from MSFS Addon Manager's settings. They are only read, never changed */
func managerRoots() []string {
	b, e := os.ReadFile(filepath.Join(os.Getenv("APPDATA"), "MSFS Addon Manager", "config.json"))
	if e != nil {
		return nil
	}
	var c struct {
		Roots []string `json:"library_roots"`
	}
	_ = json.Unmarshal(noBOM(b), &c)
	var o []string
	for _, r := range c.Roots {
		r = filepath.Clean(r)
		if filepath.IsAbs(r) && isDir(r) && !same(r, community()) && !inside(r, community()) {
			o = append(o, r)
		}
	}
	return o
}

var libAt time.Time
var libKey string
var libPk []string

/* every add-on kept in the library folders, switched on or not */
func libraryPackages() []string {
	roots := managerRoots()
	if d := loadSettings().Dir; d != "" && isDir(d) {
		in := false
		for _, r := range roots {
			in = in || same(d, r) || inside(d, r)
		}
		if !in {
			roots = append(roots, d)
		}
	}
	k := strings.Join(roots, "|")
	if k == libKey && time.Since(libAt) < 15*time.Second {
		return libPk
	}
	var o []string
	var walk func(d string, n int)
	walk = func(d string, n int) {
		for _, s := range subdirs(d) {
			p := filepath.Join(d, s)
			if strings.HasPrefix(s, ".") {
				continue
			}
			if _, e := os.Stat(filepath.Join(p, "manifest.json")); e == nil {
				o = append(o, p)
			} else if n < 5 && linkTo(p) == "" {
				walk(p, n+1)
			}
		}
	}
	for _, r := range roots {
		walk(r, 0)
	}
	libPk, libKey, libAt = o, k, time.Now()
	return o
}

/* add-ons in Community first, then the ones that are only in a library (switched off right now) */
func allPackages() (o []string, on int) {
	seen := map[string]bool{}
	com := community()
	for _, n := range subdirs(com) {
		p := filepath.Join(com, n)
		o = append(o, p)
		seen[strings.ToLower(p)] = true
		if t := linkTo(p); t != "" {
			seen[strings.ToLower(t)] = true
		}
	}
	on = len(o)
	for _, p := range libraryPackages() {
		if !seen[strings.ToLower(p)] {
			o = append(o, p)
		}
	}
	return
}

func markerAt(dir, fam string) *Marker {
	b, e := os.ReadFile(filepath.Join(dir, "skyslate.json"))
	if e != nil {
		return nil
	}
	m := Marker{}
	if json.Unmarshal(b, &m) != nil || m.App != "SkySlate" || m.Family != fam {
		return nil
	}
	return &m
}

/* where SkySlate is installed for this aircraft, and the link in Community that switches it on */
func locate(fam string) (dir, link string) {
	com, n := community(), pkgName(fam)
	es, _ := os.ReadDir(com)
	for _, e := range es {
		p := filepath.Join(com, e.Name())
		if t := linkTo(p); t != "" {
			if strings.EqualFold(filepath.Base(t), n) && markerAt(t, fam) != nil {
				return t, p
			}
		} else if strings.EqualFold(e.Name(), n) && markerAt(p, fam) != nil {
			return p, ""
		}
	}
	for _, p := range libraryPackages() {
		if strings.EqualFold(filepath.Base(p), n) && markerAt(p, fam) != nil {
			return p, ""
		}
	}
	return "", ""
}
func isOn(dir, link string) bool {
	return link != "" || dir != "" && same(filepath.Dir(dir), community())
}

/* a new install goes here */
func newHome(fam string) (string, error) {
	d := loadSettings().Dir
	if d == "" {
		return filepath.Join(community(), pkgName(fam)), nil
	}
	if !isDir(d) {
		return "", fmt.Errorf("Your install folder %s cannot be found. Connect that drive, or choose another folder in Settings", d)
	}
	return filepath.Join(d, pkgName(fam)), nil
}

/* scratch space on the same drive, never inside Community */
func scratch(dst string) (string, error) {
	d := filepath.Dir(dst)
	if same(d, community()) {
		d = packages()
	}
	return os.MkdirTemp(d, ".skyslate-")
}
func switchOn(fam, dir string) error {
	l := filepath.Join(community(), pkgName(fam))
	if linkTo(l) != "" && !isDir(l) { // a link to a folder that is gone
		_ = os.Remove(l)
	}
	if exists(l) {
		return fmt.Errorf("%s is already in Community, but SkySlate did not make it. Move it away first", pkgName(fam))
	}
	if e := makeLink(l, dir); e != nil {
		return fmt.Errorf("Windows could not link that folder into Community. Use a folder on a drive inside this PC (%v)", e)
	}
	return nil
}

/* write the package to dst. If it was somewhere else, it moves. on = show it in Community */
func put(fam, dst, ver string, on bool) ([]string, error) {
	cur, link := locate(fam)
	inCom := same(filepath.Dir(dst), community())
	atDst := cur != "" && same(cur, dst)
	if !atDst && exists(dst) && !(inCom && linkTo(dst) != "" && (link != "" && same(link, dst) || !isDir(dst))) {
		return nil, fmt.Errorf("A folder named %s is already in %s, but it is not the SkySlate in use. Move it away first", filepath.Base(dst), filepath.Dir(dst))
	}
	var files map[string][]byte
	var notes []string
	var e error
	if cur != "" && !atDst { // moving keeps the version that is installed
		files, e = readAll(cur)
	} else {
		files, notes, e = build(fam, ver)
	}
	if e != nil {
		return nil, e
	}
	tmp, e := scratch(dst)
	if e != nil {
		return nil, fmt.Errorf("SkySlate cannot write to %s (%v)", filepath.Dir(dst), e)
	}
	defer os.RemoveAll(tmp)
	neu := filepath.Join(tmp, "new")
	for p, b := range files {
		f := filepath.Join(neu, filepath.FromSlash(p))
		if e = os.MkdirAll(filepath.Dir(f), 0o755); e == nil {
			e = os.WriteFile(f, b, 0o644)
		}
		if e != nil {
			return nil, e
		}
	}
	/* set the old copy aside, and put it back if anything goes wrong */
	var undo []func()
	fail := func(e error) ([]string, error) {
		for i := len(undo) - 1; i >= 0; i-- {
			undo[i]()
		}
		libAt = time.Time{}
		return nil, e
	}
	if cur != "" {
		t := tmp
		if !atDst {
			if t, e = scratch(cur); e != nil {
				return nil, e
			}
			defer os.RemoveAll(t)
		}
		old := filepath.Join(t, "old")
		if e = os.Rename(cur, old); e != nil {
			return nil, fmt.Errorf("The installed files are in use. Close MSFS and try again (%v)", e)
		}
		undo = append(undo, func() { _ = os.Rename(old, cur) })
	}
	if !atDst {
		for _, l := range []string{link, dst} {
			if l != "" && linkTo(l) != "" {
				l, t := l, linkTo(l)
				if e = os.Remove(l); e != nil {
					return fail(e)
				}
				undo = append(undo, func() { _ = makeLink(l, t) })
			}
		}
	}
	if e = os.Rename(neu, dst); e != nil {
		return fail(e)
	}
	undo = append(undo, func() { _ = os.RemoveAll(dst) })
	if on && !inCom && !(atDst && link != "") {
		if e = switchOn(fam, dst); e != nil {
			return fail(e)
		}
	}
	libAt = time.Time{}
	return notes, nil
}
func readAll(dir string) (map[string][]byte, error) {
	o := map[string][]byte{}
	e := filepath.WalkDir(dir, func(p string, d os.DirEntry, e error) error {
		if e != nil || d.IsDir() {
			return e
		}
		b, e := os.ReadFile(p)
		r, _ := filepath.Rel(dir, p)
		o[filepath.ToSlash(r)] = b
		return e
	})
	return o, e
}

/* A reinstall keeps the tablet's version. update puts on the newest one */
func install(fam string, update bool) ([]string, error) {
	if packages() == "" {
		return nil, errors.New("Choose your MSFS packages folder first")
	}
	cur, link := locate(fam)
	on := cur == "" || isOn(cur, link) // stay where it is, and stay off if it was switched off
	if tablet(fam).Version == "" {     // first use, or GitHub was out of reach until now
		check(exePath(), false)
		for i := 0; i < 60 && getUp().State == "checking"; i++ {
			time.Sleep(250 * time.Millisecond)
		}
	}
	t := tablet(fam)
	ver := t.Version
	if m := markerAt(cur, fam); cur != "" && m != nil && !update && kept(fam, m.Version) {
		ver = m.Version
	} else if ver != "" && compare(version, t.App) < 0 {
		return nil, fmt.Errorf("The new %s tablet needs a newer SkySlate EFB. Open Settings and click Check now", label(fam))
	}
	if cur == "" {
		var e error
		if cur, e = newHome(fam); e != nil {
			return nil, e
		}
	}
	notes, e := put(fam, cur, ver, on)
	forgetPayload() // do not hold on to the unpacked files
	if e == nil {
		prune(fam, ver)
	}
	if e == nil && on && fam == "dc6" {
		notes = append(notes, dc6Retire()...)
	}
	return notes, e
}
func uninstall(fam string) error {
	cur, link := locate(fam)
	if cur == "" {
		return errors.New("SkySlate is not installed here")
	}
	tmp, e := scratch(cur)
	if e != nil {
		return e
	}
	defer os.RemoveAll(tmp)
	if e = os.Rename(cur, filepath.Join(tmp, "old")); e != nil {
		return fmt.Errorf("The installed files are in use. Close MSFS and try again (%v)", e)
	}
	if link != "" {
		_ = os.Remove(link)
	}
	libAt = time.Time{}
	return nil
}

/* choose the install folder ("" = Community) and move what is already installed */
func setHome(d string) error {
	if packages() == "" {
		return errors.New("Choose your MSFS packages folder first")
	}
	d = strings.Trim(strings.TrimSpace(d), `"`)
	if d != "" {
		d = filepath.Clean(d)
		if same(d, community()) {
			d = ""
		} else if !filepath.IsAbs(d) || !isDir(d) {
			return errors.New("That folder was not found")
		} else if inside(d, community()) || same(d, packages()) {
			return errors.New("Choose a folder outside your MSFS folder, or use Community")
		} else if _, e := os.Stat(filepath.Join(d, "manifest.json")); e == nil {
			return errors.New("That folder is an add-on. Choose the folder that holds your add-ons")
		} else if t, e := os.MkdirTemp(d, ".skyslate-"); e != nil {
			return errors.New("SkySlate is not allowed to write to that folder")
		} else {
			_ = os.RemoveAll(t)
		}
	}
	for _, fam := range families {
		cur, link := locate(fam)
		if cur == "" {
			continue
		}
		to := filepath.Join(community(), pkgName(fam))
		if d != "" {
			to = filepath.Join(d, pkgName(fam))
		}
		if same(cur, to) {
			continue
		}
		if _, e := put(fam, to, "", isOn(cur, link)); e != nil {
			return fmt.Errorf("PMDG %s: %w", label(fam), e)
		}
	}
	s := loadSettings()
	s.Dir = d
	libAt = time.Time{}
	return saveSettings(s)
}
