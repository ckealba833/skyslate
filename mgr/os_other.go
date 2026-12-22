//go:build !windows

package main

import (
	"fmt"
	"os"
)

func alert(s string)             { fmt.Println(s) }
func openApp(u string)           { fmt.Println(u) }
func openFolder(p string)        {}
func simRunning() bool           { return os.Getenv("SKYSLATE_RUNNING") != "" }
func browse() string             { return os.Getenv("SKYSLATE_BROWSE") }
func makeLink(l, t string) error { return os.Symlink(t, l) }
