package main

import (
	"encoding/binary"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"unicode/utf16"
	"unsafe"
)

func alert(s string) {
	t, _ := syscall.UTF16PtrFromString("SkySlate")
	m, _ := syscall.UTF16PtrFromString(s)
	syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(m)), uintptr(unsafe.Pointer(t)), 0x10)
}
func openApp(url string) {
	for _, b := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles"), os.Getenv("LOCALAPPDATA")} {
		for _, p := range []string{`Microsoft\Edge\Application\msedge.exe`, `Google\Chrome\Application\chrome.exe`} {
			f := filepath.Join(b, p)
			if _, e := os.Stat(f); b != "" && e == nil {
				if exec.Command(f, "--app="+url, "--window-size=1180,820").Start() == nil {
					return
				}
			}
		}
	}
	_ = exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
}
func openFolder(p string) { _ = exec.Command("explorer.exe", p).Start() }

/* look at the list of running programs for MSFS 2024 */
func simRunning() bool {
	h, e := syscall.CreateToolhelp32Snapshot(syscall.TH32CS_SNAPPROCESS, 0)
	if e != nil {
		return false
	}
	defer syscall.CloseHandle(h)
	var p syscall.ProcessEntry32
	p.Size = uint32(unsafe.Sizeof(p))
	for e = syscall.Process32First(h, &p); e == nil; e = syscall.Process32Next(h, &p) {
		if strings.EqualFold(syscall.UTF16ToString(p.ExeFile[:]), "FlightSimulator2024.exe") {
			return true
		}
	}
	return false
}

/* Windows' own folder picker. "" when it is cancelled */
func browse() string {
	c := exec.Command("powershell.exe", "-NoProfile", "-STA", "-Command", `[Console]::OutputEncoding=[Text.Encoding]::UTF8; Add-Type -AssemblyName System.Windows.Forms; $o=New-Object Windows.Forms.Form -Property @{TopMost=$true}; $d=New-Object Windows.Forms.FolderBrowserDialog; $d.Description='Choose the folder that holds your add-ons'; if($d.ShowDialog($o) -eq 'OK'){[Console]::Write($d.SelectedPath)}`)
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	b, _ := c.Output()
	return strings.TrimSpace(strings.TrimPrefix(string(b), "\ufeff"))
}

/* a directory junction, the kind of link MSFS Addon Manager makes. It needs no administrator rights */
func makeLink(link, target string) error {
	if strings.HasPrefix(target, `\\`) {
		return errors.New("network folders cannot be linked")
	}
	if e := os.Mkdir(link, 0o755); e != nil {
		return e
	}
	sub, show := utf16.Encode([]rune(`\??\`+target)), utf16.Encode([]rune(target))
	s, p := len(sub)*2, len(show)*2
	b := binary.LittleEndian.AppendUint32(nil, 0xA0000003) // IO_REPARSE_TAG_MOUNT_POINT
	for _, v := range []int{8 + s + 2 + p + 2, 0, 0, s, s + 2, p} {
		b = binary.LittleEndian.AppendUint16(b, uint16(v))
	}
	for _, u := range [][]uint16{sub, {0}, show, {0}} {
		for _, c := range u {
			b = binary.LittleEndian.AppendUint16(b, c)
		}
	}
	n, e := syscall.UTF16PtrFromString(link)
	if e == nil {
		var h syscall.Handle
		h, e = syscall.CreateFile(n, syscall.GENERIC_WRITE, 0, nil, syscall.OPEN_EXISTING, syscall.FILE_FLAG_BACKUP_SEMANTICS|syscall.FILE_FLAG_OPEN_REPARSE_POINT, 0)
		if e == nil {
			var got uint32
			e = syscall.DeviceIoControl(h, 0x900A4, &b[0], uint32(len(b)), nil, 0, &got, nil) // FSCTL_SET_REPARSE_POINT
			_ = syscall.CloseHandle(h)
		}
	}
	if e != nil {
		_ = os.Remove(link)
	}
	return e
}
