# Skill Training Advisor

An [Alt1 Toolkit](https://runeapps.org/alt1) app for RuneScape 3. Pick a skill and a goal —
**Efficient**, **AFK** or **Profit** — and it lays out the wiki's best training methods for
your level: what to do now, what unlocks next, the equipment worth bringing, the other
levels/quests you need, and a map button for every training spot.

![The app showing Herblore methods](docs/screenshot.png)

It reads your levels straight off the game: click **Read levels** with your skills panel
open and it OCRs all 29 skills in one go (requirement lines like "90 Smithing" then get
live ✓/✗ ticks). No panel on screen, or not running Alt1? Type your level instead —
everything else still works.

**Map** buttons open a positioned world map in a popup — the wiki's official map tiles
(game icons, lodestones and all) centred on the exact spot with a marker and floor
switcher. The RuneApps world map sadly can't be opened at coordinates from outside, so
there's a plain button for it in the footer instead.

**Full wiki guide** fetches the live training guide page from the RuneScape Wiki into a
panel, so the app's curated cards can never strand you on stale advice — the current
wiki text is one click away, and each method card's title deep-links to its section.

## Install

The app has to be served over http; Alt1 won't load it off the filesystem. Nothing needs
installing to run it — **double-click `serve.cmd`**.

It serves this folder with whatever it finds on the PC, trying `node`, then `py`, then
`python`, then `python3`. A console window opens and prints:

```
alt1://addapp/http://localhost:8231/appconfig.json
```

Paste that into the address bar of **Alt1's own browser** and the app installs. Give it
**screen capture** permission when Alt1 asks — that's what the level reading depends on.
Leave the console window open while you play; closing it stops the server.

Pass a port as an argument (`serve.cmd 9000`) if 8231 is taken. The server binds to
127.0.0.1 only, so it isn't reachable from anywhere else and Windows won't ask about the
firewall.

`npm install` is only for the development tools (the test runner and the calibration
script) — the app itself has no runtime dependencies beyond the vendored files.

### Hosting it on GitHub Pages instead

The folder is a static site with no build step, so putting it on GitHub Pages gives you a
permanent install URL and you never run the server again.

With GitHub Desktop: **File > Add local repository**, point it at this folder (it's
already a git repo), then **Publish repository** — name it `skill-training-advisor` and
untick "Keep this code private", since Pages needs a public repo on a free account.

Then on github.com: **Settings > Pages > Source: Deploy from a branch > main > / (root) >
Save**.

Install from `alt1://addapp/https://projects.scottcardone.com/skill-training-advisor/appconfig.json`.
`.nojekyll` is already in place so Pages serves the folder as-is, and `node_modules` is
gitignored so it never gets uploaded.

## Using it

- **Skill + goal**: pick from the dropdown, then choose Efficient / AFK / Profit. Skills
  with no methods for a goal (nothing AFK about Herblore) fall back to Efficient and say so.
- **Read levels** wants the skills grid on screen at 100% interface scale. The panel can
  be docked or floating anywhere, and both the standard 3-column layout and a narrower
  2-column reflow are read (the grid is re-detected on every read, so small game-update
  shifts self-heal too). It reads both numbers on each tile and keeps the lower one, so
  temporary boosts don't inflate your level (if you use level *targets*, the target line
  is ignored the same way). Interface scale other than 100% defeats pixel-font OCR —
  that's a hard limit of the Alt1 approach (most OCR apps share it); at other scales, use
  manual entry, or send a debug capture so a calibration profile for that scale can be
  built.
- **Do now** cards are the methods for your level bracket, best first; **Next unlocks**
  previews what's coming with the level it needs. Method titles open that section of the
  wiki guide; equipment chips open the item's wiki page.
- Locations list access requirements and the handiest teleport; **Map** opens the spot in
  a popup window. The map overlays the whole teleport network in toggleable groups —
  lodestones, teleport spells (standard, Ancient, Lunar, Livid Farm), enchanted jewellery
  (glory, duelling, games, skills, combat, traveller's, wealth, digsite), item teleports
  (ectophial, TokKul-Zo, Drakan's medallion, achievement rewards…), wicked hood altars,
  gnome gliders, fairy rings, spirit trees and charter ports (~180 markers) — and the top
  bar names the three nearest teleports with distance and direction (click one to pan to
  it). The catalogue lives in `data/teleports.json`; adding one is a single line.

## If reading doesn't work

Click **reader debug** at the bottom of the app first: it shows whether Alt1 is linked,
whether the anchor was found, how many tiles read, and gives you a **Download this
capture** button — a PNG of exactly what the reader saw.

The pixel template and grid geometry were calibrated from a 100% interface-scale
screenshot. If you play at a different scale (or a game update moves the skills panel),
recalibrate against that debug capture (or any lossless screenshot with the skills panel
open):

1. `npm install` once, then `node tools/calibrate.js path\to\alt1-capture.png`
2. If the dry run reads your levels correctly, run it again with `--write`.

`npm test` runs the data validation and logic tests; drop a skills-panel screenshot in
`test/` and it exercises the whole reading pipeline too (test PNGs are gitignored).

## Data

`data/skills/*.json` is a curated snapshot of the wiki's pay-to-play training guides
(August 2026): per skill, 4–9 methods tagged by goal, with rates, equipment, unlocks and
locations. `data/locations.json` maps location names to game coordinates for the map
popup. `data/index.json` lists the skills, per-skill level caps, and the map tile version.

When the meta shifts, edit the JSON — no build step — or lean on the **Full wiki guide**
panel, which is always live. If map tiles stop loading, the wiki bumped its tile version:
put the new date in `mapVersions` in `data/index.json` (the app probes the list in order).

Training data adapted from the [RuneScape Wiki](https://runescape.wiki), available under
[CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/). Map tiles ©
[Weird Gloop](https://weirdgloop.org) & Jagex. This is a fan tool, not affiliated with
Jagex.
