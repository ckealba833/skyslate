package main

/* MSFS's own list of programs to start with it, exe.xml. SkySlate only ever adds or removes its own entry.
   Everything else in the file stays exactly as it was, byte for byte. */

import (
	"bytes"
	"encoding/binary"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"unicode/utf16"
	"unicode/utf8"
)

const waitArg = "--wait"

/* where MSFS 2024 keeps its settings: Steam, then the Microsoft Store */
func simDirs() (o []string) {
	for _, d := range []string{filepath.Join(os.Getenv("APPDATA"), "Microsoft Flight Simulator 2024"),
		filepath.Join(os.Getenv("LOCALAPPDATA"), "Packages", "Microsoft.Limitless_8wekyb3d8bbwe", "LocalCache")} {
		if isFile(filepath.Join(d, "UserCfg.opt")) {
			o = append(o, d)
		}
	}
	return
}

type launchList struct {
	XMLName  xml.Name
	Disabled string `xml:"Disabled"`
	Addons   []struct {
		Name     string `xml:"Name"`
		Disabled string `xml:"Disabled"`
		Path     string `xml:"Path"`
	} `xml:"Launch.Addon"`
}

func parseList(s string) (*launchList, error) {
	if !utf8.ValidString(s) { // an older Windows encoding, one byte a letter. Only this reading copy is changed
		r := make([]rune, len(s))
		for i := range len(s) {
			r[i] = rune(s[i])
		}
		s = string(r)
	}
	d := xml.NewDecoder(strings.NewReader(strings.TrimPrefix(s, "\ufeff")))
	d.CharsetReader = func(_ string, r io.Reader) (io.Reader, error) { return r, nil }
	d.Strict = true
	l := launchList{}
	bad := errors.New("MSFS's start list (exe.xml) has a mistake in it, so SkySlate left it alone")
	if e := d.Decode(&l); e != nil || !strings.EqualFold(l.XMLName.Local, "SimBase.Document") {
		return nil, bad
	}
	for { // nothing but white space may follow
		t, e := d.Token()
		if e == io.EOF {
			return &l, nil
		}
		if c, ok := t.(xml.CharData); e != nil || ok && len(bytes.TrimSpace(c)) > 0 {
			return nil, bad
		} else if _, el := t.(xml.StartElement); el {
			return nil, bad
		}
	}
}

/* the file as text, and the way back to the bytes it had */
func listText(b []byte) (string, func(string) []byte) {
	if len(b) > 1 && b[0] == 0xff && b[1] == 0xfe && len(b)%2 == 0 {
		u := make([]uint16, 0, len(b)/2)
		for i := 2; i < len(b); i += 2 {
			u = append(u, binary.LittleEndian.Uint16(b[i:]))
		}
		return string(utf16.Decode(u)), func(s string) []byte {
			o := []byte{0xff, 0xfe}
			for _, c := range utf16.Encode([]rune(s)) {
				o = binary.LittleEndian.AppendUint16(o, c)
			}
			return o
		}
	}
	return string(b), func(s string) []byte { return []byte(s) }
}

/* plain ASCII with character references, so the file's encoding does not matter */
func xmlText(s string) string {
	var b strings.Builder
	for _, r := range s {
		switch {
		case r == '&' || r == '<' || r == '>' || r == '"' || r > 126:
			fmt.Fprintf(&b, "&#%d;", r)
		default:
			b.WriteRune(r)
		}
	}
	return b.String()
}

var addonRe = regexp.MustCompile(`(?s)[ \t]*<Launch\.Addon>.*?</Launch\.Addon>[ \t]*\r?\n?`)
var nameRe = regexp.MustCompile(`<Name>\s*` + regexp.QuoteMeta(appName) + `\s*</Name>`)
var endRe = regexp.MustCompile(`(?i)[ \t]*</SimBase\.Document>`)

const emptyList = "<?xml version=\"1.0\" encoding=\"utf-8\"?>\r\n<SimBase.Document Type=\"Launch\" version=\"1,0\">\r\n  <Descr>Launch</Descr>\r\n  <Filename>exe.xml</Filename>\r\n  <Disabled>False</Disabled>\r\n  <Launch.ManualLoad>False</Launch.ManualLoad>\r\n</SimBase.Document>\r\n"

/* exe = "" takes our entry out */
func editList(b []byte, exe string) ([]byte, error) {
	s, back := listText(b)
	if _, e := parseList(s); e != nil {
		return nil, e
	}
	s = addonRe.ReplaceAllStringFunc(s, func(x string) string {
		if nameRe.MatchString(x) {
			return ""
		}
		return x
	})
	if exe != "" {
		at := endRe.FindAllStringIndex(s, -1)
		if len(at) != 1 {
			return nil, errors.New("MSFS's start list (exe.xml) could not be read, so SkySlate left it alone")
		}
		nl := "\n"
		if strings.Contains(s, "\r\n") || !strings.Contains(s, "\n") {
			nl = "\r\n"
		}
		i := at[0][0]
		pre := ""
		if !strings.HasSuffix(s[:i], "\n") {
			pre = nl
		}
		s = s[:i] + pre + strings.Join([]string{"  <Launch.Addon>", "    <Name>" + appName + "</Name>", "    <Disabled>False</Disabled>", "    <Path>" + xmlText(exe) + "</Path>", "    <CommandLine>" + waitArg + "</CommandLine>", "  </Launch.Addon>", ""}, nl) + s[i:]
	}
	if _, e := parseList(s); e != nil {
		return nil, e
	}
	return back(s), nil
}

/* "" = not there. off = MSFS has the whole list, or our entry, switched off */
func listed() (path string, off bool) {
	for _, d := range simDirs() {
		b, e := os.ReadFile(filepath.Join(d, "exe.xml"))
		if e != nil {
			continue
		}
		s, _ := listText(b)
		l, e := parseList(s)
		if e != nil {
			continue
		}
		for _, a := range l.Addons {
			if strings.TrimSpace(a.Name) == appName {
				return strings.TrimSpace(a.Path), strings.EqualFold(strings.TrimSpace(l.Disabled), "true") || strings.EqualFold(strings.TrimSpace(a.Disabled), "true")
			}
		}
	}
	return "", false
}
func writeList(exe string) error {
	ds := simDirs()
	if len(ds) == 0 && exe != "" {
		return errors.New("The MSFS 2024 settings folder was not found. Start MSFS once, close it, and try again")
	}
	for _, d := range ds {
		p := filepath.Join(d, "exe.xml")
		b, e := os.ReadFile(p)
		fresh := os.IsNotExist(e)
		if e != nil && !fresh {
			return e
		}
		if fresh {
			if exe == "" {
				continue
			}
			b = []byte(emptyList)
		}
		n, e := editList(b, exe)
		if e != nil {
			return e
		}
		if bytes.Equal(n, b) {
			continue
		}
		if !fresh && exe != "" && !nameRe.Match(b) {
			if e = os.WriteFile(p+".before SkySlate", b, 0o644); e != nil {
				return e
			}
		}
		if e = os.WriteFile(p+".new", n, 0o644); e == nil {
			e = os.Rename(p+".new", p)
		}
		if e != nil {
			return fmt.Errorf("MSFS's start list could not be changed (%v)", e)
		}
	}
	return nil
}
