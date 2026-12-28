<img src="art/logo.svg" width="96" alt="">

# SkySlate EFB

Better tablets for the PMDG 777, 737 and DC-6 in Microsoft Flight Simulator 2024, by Ridgeback. One app installs, updates and removes them.

| 777 | 737 | DC-6 |
|---|---|---|
| <img src="mgr/assets/previews/777.jpg" width="270" alt="The 777 tablet"> | <img src="mgr/assets/previews/737.jpg" width="270" alt="The 737 tablet"> | <img src="mgr/assets/previews/dc6.jpg" width="270" alt="The DC-6 tablet"> |
| Home Screen, apps and folders, guided flight, fuel trend, descent with the wind, charts with your position, ground, performance, runway comparison, cross-check, weather along the route, NOTAMs in plain words, holding, diversions, ETOPS, technical log, flight reports | The same tablet, made for the 737 | A paper tablet you can write on: VOR route builder, load sheet, forecast, NOTAMs, nearest airports, navigation log, normal and non-normal checklists, power settings, engine history, engine start smoke |

## Get it

1. Download **SkySlate.exe** from [Releases](../../releases/latest).
2. Close MSFS. If you use another add-on that changes the tablet, uninstall it first.
3. Open SkySlate.exe and check the few settings it asks for the first time.
4. Choose your aircraft at the top, then click **Install**.
5. Start MSFS and open the tablet.

Windows may show "Windows protected your PC". Click **More info**, then **Run anyway**.

The app and each tablet update on their own from this page. SkySlate.exe downloads only the tablet you install or update, and a tablet only changes when you click **Update**. PMDG's own files are never changed, so Uninstall brings the original tablet back.

The DC-6 needs a few changed cockpit files. SkySlate makes them on your PC from your own copy of the aircraft, and none are included here. Questions are answered under **Help** in the app.

## On your iPad, Android tablet or phone

Open **Settings, Your real tablet** in the app and switch it on. Scan the code with your tablet on the same Wi-Fi. The code is also on every cockpit tablet, under Settings, so you can connect while the aircraft is loaded. Then the whole cockpit tablet is there, by touch: every app, the map, charts, pens and loading. Whatever you do on one shows on the other. The page fills the screen and keeps it on.

MSFS starts a small hidden helper from its own start list (`exe.xml`). The helper only waits. The page for your tablet opens when a PMDG aircraft with SkySlate is loaded, closes about a minute after you leave it, and the helper ends with MSFS. Only your home network can reach the page, and only with the long key in its address. Switching it off takes the helper out of the start list again, and no other entry in that list is touched.

## Install folder

SkySlate installs to your Community folder. To keep it somewhere else, open **Settings, Install folder**. Library folders from MSFS Addon Manager are listed there, and you can choose any other folder. SkySlate then puts a link in Community, the same kind MSFS Addon Manager uses, so you can switch it on and off there.

## One setting for all tablets

Your SimBrief username and kilograms or pounds are asked at the first launch and are in **Settings** after that. They go to all three tablets. You can still change them on each tablet.

## Pictures and checklists

Add wallpapers, manuals (PDF, pictures or text) and checklists in the app, or drop them on the tablet you see there. They live in `Documents\SkySlate`. Name a picture `PAL.jpg` in `Wallpapers\Airline` to show it on PAL liveries. Click **Apply** in the app after any change.

## For development

- `src/` is the 777 and 737 tablet, and `dc6/` is the DC-6 tablet. `python build.py` joins them into `tablets/` (run `npm install` first, for the small icons).
- `tablets/tablets.json` holds each tablet's version, its "What's new" list and the oldest app that can install it. **Raise the version whenever a tablet changes**, or the build stops and says so.
- `link/words.js` puts NOTAMs into plain words for all three tablets.
- `link/link.js` sends the screen to a real tablet and does what is touched there, for all three aircraft. `mgr/real.go` carries it, `mgr/startlist.go` handles `exe.xml`, and `mgr/assets/real.html` is the page on the real tablet.
- `mgr/` is the Windows app, in Go. `tablets/` is committed, so GitHub only needs Go and Python to build.
- `python pack.py out` packs the tablets. To try them with the app, set `SKYSLATE_TABLETS` to that folder.
- Every push to `main` publishes only what changed: a tablet with a new version, or the app when something in `mgr/` changed. The title of the last commit that touched `mgr/` becomes the "What's new" line in the app.
- `art/icons.py` draws the app icons, and `mgr/icon.py` draws the Windows app icon.
- The terrain map uses NASA's Global Imagery Browse Services (GIBS), and forecasts come from Open-Meteo.com. Both are free and need no key.
- Taxiways on the Airport map come from OpenFreeMap (OpenMapTiles layout), with data from OpenStreetMap. Holdover times are from the FAA Holdover Time Guidelines, winter 2026-2027. Check them again every August.
- `tests/` needs your own PMDG files, which are not included here. `leak.py` checks for memory leaks, `long.py` watches a long flight, `far.py` drives a real tablet by touch, and `help.py` takes the pictures for Help.

Unofficial add-on. For flight simulation only. Not made or supported by PMDG, Microsoft, Navigraph, Lufthansa Systems or SimBrief. See `LICENSES.txt` for the open source parts.
