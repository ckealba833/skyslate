<img src="art/logo.svg" width="96" alt="">

# SkySlate EFB for PMDG

Better tablets for the PMDG 777, 737 and DC-6 in Microsoft Flight Simulator 2024, by Ridgeback. One app installs, updates and removes them.

| 777 | 737 | DC-6 |
|---|---|---|
| <img src="mgr/assets/previews/777.jpg" width="270" alt="The 777 tablet"> | <img src="mgr/assets/previews/737.jpg" width="270" alt="The 737 tablet"> | <img src="mgr/assets/previews/dc6.jpg" width="270" alt="The DC-6 tablet"> |
| Home Screen, apps and folders, guided flight, charts with your position, ground, performance, ETOPS, landing reports | The same tablet, made for the 737 | A paper tablet you can write on: VOR route builder, load sheet, checklists, power settings, engine start smoke |

## Get it

1. Download **SkySlate.exe** from [Releases](../../releases/latest).
2. Close MSFS. If you use EFB+, uninstall it first.
3. Open SkySlate.exe, then click **Install** on your aircraft.
4. Start MSFS and open the tablet.

Windows may show "Windows protected your PC". Click **More info**, then **Run anyway**.

The app updates itself from this page. A tablet only changes when you click **Update** on its card. PMDG's own files are never changed, so Uninstall brings the original tablet back.

The DC-6 needs a few changed cockpit files. SkySlate makes them on your PC from your own copy of the aircraft, and none are included here. Questions are answered under **Help** in the app.

## Install folder

SkySlate installs to your Community folder. To keep it somewhere else, open **Settings, Install folder**. Library folders from MSFS Addon Manager are listed there, and you can choose any other folder. SkySlate then puts a link in Community, the same kind MSFS Addon Manager uses, so you can switch it on and off there.

## Pictures and checklists

Add wallpapers, manuals (PDF, pictures or text) and checklists in the app. They live in `Documents\SkySlate`. Name a picture `PAL.jpg` in `Wallpapers\Airline` to show it on PAL liveries. Click **Apply** in the app after any change.

## For development

- `src/` is the 777 and 737 tablet, and `dc6/` is the DC-6 tablet. `python build.py` joins it into `mgr/assets/` (run `npm install` first, for the small icons)
- `art/icons.py` draws the app icons, and `mgr/icon.py` draws the Windows app icon.
- `mgr/assets/tablets.json` holds each tablet's version and its "What's new" list. Raise the version there whenever a tablet changes.
- `mgr/` is the Windows app, in Go. `mgr/assets/` is committed, so GitHub only needs Go to build.
- Every push to `main` builds SkySlate.exe and publishes it. The commit title becomes the "What's new" line in the app.
- `tests/` needs your own PMDG files, which are not included here.

Unofficial add-on. For flight simulation only. Not made or supported by PMDG, Microsoft, Navigraph, Lufthansa Systems or SimBrief. See `LICENSES.txt` for the open source parts.
