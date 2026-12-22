# SkySlate

A tablet upgrade for the PMDG 737 and 777 in Microsoft Flight Simulator 2024, by Ridgeback.

## Get it

1. Download **SkySlate.exe** from [Releases](../../releases/latest).
2. Close MSFS. If you use EFB+, uninstall it first.
3. Open SkySlate.exe, then click **Install on 777** or **Install on 737**.
4. Start MSFS and open the tablet.

Windows may show "Windows protected your PC". Click **More info**, then **Run anyway**.

SkySlate updates itself from this page. PMDG's own files are never changed, so Uninstall brings the original tablet back.

## Pictures and checklists

They live in `Documents\SkySlate`. Name a picture `PAL.jpg` in `Wallpapers\Airline` to show it on PAL liveries. Click **Apply** in the app after any change.

## For development

- `src/` is the tablet. `python build.py` joins it into `mgr/assets/` (run `npm install` first, for the icons and font).
- `mgr/` is the Windows app, in Go. `mgr/assets/` is committed, so GitHub only needs Go to build.
- Every push to `main` builds SkySlate.exe and publishes it. The commit title becomes the "What's new" line in the app.
- `tests/` needs your own PMDG files, which are not included here.

Unofficial add-on. For flight simulation only. Not made or supported by PMDG, Microsoft, Navigraph, Lufthansa Systems or SimBrief. See `LICENSES.txt` for the open source parts.
