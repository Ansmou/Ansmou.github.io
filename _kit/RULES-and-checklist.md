# Kid-friendly polish: brief for game workers

## Context
The user's young kids play 13 small browser games (single `index.html` each, GitHub Pages, all on the shared origin `ansmou.github.io`).
Repos live in `C:\Users\ansar\Documents\Ansarmou git work\<game>\` and every repo is already on branch `improve/kid-friendly-polish`.
An audit found problems; you are fixing the ones listed for YOUR games. Kids' saved progress/creations live in each browser's localStorage.

## ABSOLUTE RULES (data safety: the user said "THEY NEED THEIR DATA")
1. NEVER rename, remove or change the shape of an existing localStorage key. Never clear, overwrite, migrate, reset or "repair" existing saved data. Do not touch the code paths that read/write existing saves except to add try/catch-safe reads you are 100% sure are equivalent. When in doubt, leave it alone.
2. NO import / restore / reset / "start over" features that could overwrite saves. Export-only features are fine but are NOT requested.
3. New persistence (only for games that had none, or brand-new totals) must use a NEW key named after the game (e.g. `diggerDock`), wrapped in try/catch, with sane defaults, never touching other keys. See digger-dock for the exact pattern.
4. Do not commit, push, merge, switch branches, or touch other repos. Leave your edits uncommitted on the current branch.
5. Do not edit `lm-kit.js`, `lm-kit.css`, `apply_kit.py`, `check_js.py` or other games' config. If you need a kit change, say so in your report.
6. Do NOT use any browser tools (Browser pane / Chrome / Playwright / computer-use) and do not start servers: the lead uses the single shared browser. Work by reading code and reasoning; the lead will test visually and send fixes back.
7. Be conservative: smallest possible edits, keep the cheerful look (cream/brown cards, chunky rounded buttons, orange CTAs, emoji art). No redesigns, no new dependencies, no external files or fonts.
8. Edit `index.html` with the Edit tool (CRLF line endings are handled). Never rewrite the whole file. Never delete the auto-generated blocks between `<!-- LM-KIT:START -->`..`END` and `<!-- LM-FIXES:START -->`..`END`.

## The shared kit (already built; read `lm-kit.js` and `lm-kit.css` in this folder once)
`apply_kit.py <game>` injects, near the top of `<head>`: meta description / theme-color / og tags, `window.LM_CONFIG`, the kit JS and kit CSS; and (just before `</head>`) the game's own fixes CSS. It is idempotent: re-run it after changing your config or fixes file.
What the kit ALREADY does for every game (don't duplicate): floating 44px Home button that asks "Back to Little Machines?" first; `user-select:none` + no long-press callout (inputs excepted); visible focus ring; `prefers-reduced-motion`; aria-labels for emoji-only buttons; every `AudioContext` routed through one gain (global mute) and suspended while the tab is hidden; `setInterval` callbacks skipped while hidden; one-time safety copy of listed saves (`saveKeys`/`savePrefixes`, key + `_backup_v1`, small saves only).

Your per-game config file: `games.d/<game>.json` (create it). Fields:
- `mute` (bool): true ONLY if the game has NO sound button of its own (then the kit shows a 🔊 mute button, default top-right, restyle with `muteStyle`). Games that already have a sound toggle: false.
- `homeStyle` (CSS text applied to the Home button, default top-left, 6px offset): choose a spot that does NOT cover any HUD/button/gear/joystick in portrait phone (375x812), landscape phone (812x375), tablet (768x1024) and desktop (1280x800). Read the game's HTML/CSS/canvas layout to find a free corner; example: `left:auto;right:calc(8px + env(safe-area-inset-right,0px))`. If every corner is busy, make room with a small padding change in your fixes CSS rather than overlapping. Keep `muteStyle` clear of `homeStyle` and of the game's HUD.
- `themeColor` (the game's background colour), `description` (copy from the hub text given below), `leaveNote` (one honest sentence: what is kept / what stops), `saveKeys` (exact existing localStorage keys the game uses) and/or `savePrefixes`.
Your per-game fixes file: `fixes/<game>.css` (create it). It is loaded AFTER the game's own CSS, so equal-specificity rules win; use `!important` only when needed. Use media queries for phone/tablet/landscape as needed.

## What to fix (apply to each assigned game; skip what does not apply and say why)
A. Tap targets: every interactive control (buttons, pills, tabs, sliders' thumbs, zoom +/-, sound/pause/view buttons) at least 44x44 CSS px of hit area (can be padding/min-size; keep visual balance). Check canvas-drawn controls too (hit radius) but do not change game physics.
B. Text: no readable UI text below 12px (prefer 13-14px for kid UI text, labels and HUD numbers). Decorative micro-labels inside tiny icons may stay but should be justified. Watch for `font-size` in px, rem, em and inline `style=` and JS-created elements.
C. Contrast: normal text >= 4.5:1, large text >= 3:1. Common offenders: white text on orange/pink/green gradients, light labels on sky/cream backgrounds, faded/locked cards. Fix by darkening text or the fill; keep the brand look.
D. Overlaps / clipping: nothing covers the HUD or controls (including the kit's Home/mute buttons); tab rows that scroll sideways need a visible hint (edge fade or arrow) or wrapping; no text cut off at 375px width.
E. Pause when hidden: the kit already stops sound and `setInterval` callbacks. Check that nothing else can jump or time out unfairly when the tab returns (e.g. wall-clock `Date.now()`/`performance.now()` timers, `setTimeout` chains for patience/countdowns, `dt` that is not clamped). Add a clamp (`Math.min(dt, .05)`) or a small `visibilitychange`/`lm:hidden`/`lm:visible` hook only where needed and safe. Do not change normal gameplay.
F. Big screens: if the game is a narrow phone-shaped column on a 1280x800 window, make the play area use the space sensibly (e.g. scale up to the available height, keep aspect) without breaking phones; skip if risky.
G. Progress saving for games that have none (new key only, see rule 3): keep it tiny (best level/stars/high score/totals), show it on the start card, optionally a "Continue" button; never change gameplay rules.
H. Anything game-specific below.
Finish with: `python <kit>\apply_kit.py <game>` then `python <kit>\check_js.py <game>` (must print `js=OK` and equal div counts).

## Reference example (read it): digger-dock
`games.d/digger-dock.json`, `fixes/digger-dock.css`, and in `digger-dock\index.html` search `diggerDock` / `SAVED` for the new-key save pattern, the start-card stats line (`saveLine`) and the Continue button (`btnCont`).

## Hub descriptions (use for `description`)
airport-adventure: Help Maya catch her flight: check-in, security, boarding... and TAKE OFF! You are the pilot.
tower-time: You are the TOWER! Draw flight paths with your finger and land every plane. Mind the wind!
final-approach: Fly real flight physics! Land the trainer, the airliner or the jet, pilot view or outside view, day or night.
sky-captain: Fly your own plane! Take off, turn and climb, chase rainbow hoops over the islands, land on water or runway.
physics-lab: Play, experiment and discover how the world works! 37 interactive physics lessons for ages 8-12, IGCSE foundations.
digger-dock: Drive a real excavator with gear levers! Dig up buried treasure and load the truck.
excavator-pro: Four real hydraulic levers: boom, stick, bucket and swing! Dig the wall and load the haul truck like a pro.
world-treasures: Explore the world map! Discover which country gives us oil, gold, coffee, diamonds, and deliver them!
modest-atelier: Run a little fashion studio! Style modest looks for real client wishes: colours, fabrics, occasions.
pizza-pronto: Run your pizzeria! Build pizzas by hand, bake them just right, and deliver before patience runs out.
paint-create: Look at the picture, then paint it yourself! A friendly art judge gives tips and stars.
dream-home: Build a house, pick rooms, furnish and decorate everything your way: sofas, beds, lights, wallpaper, floors and 200+ more!

## Audit numbers measured on the live pages (phone 375x812 unless noted)
- excavator-pro: 🔊 39x31; 9 text elements <12px (lever labels ~11px); canvas full-screen; no saves at all.
- world-treasures: zoom ➕/➖ 43x31; white text on orange CTAs (~2:1); tab row clipped at the right edge ("Atlas"); no sound button; save key `worldTreasures`.
- pizza-pronto: 🛒 Shop 80x31, 🪵 BAKE 69x29; bottom hint contrast 3.9; no sound button; save key `pizzaPronto`; patience timers must not run while hidden.
- modest-atelier: 8 targets ~31px (Clients, My Studio, 🔊 40x29...), 16 text elements <12px (down to 9.3px), tab labels 3.0-3.8:1; has its own sound button `#sndBtn`; save key `modestAtelier`; on desktop the scene stays phone-shaped.
- paint-create: 69 text elements <12px (min 9.9px), 30 contrast flags (challenge card captions ~2.9-3.2:1), 22 `<canvas>` thumbnails drawn at load (make them lazy/cheap only if safe); no sound button; save key `paintCreate` (artwork; may be large, treat as sacred).
- physics-lab: 20 text elements <12px (min 10.6px), header buttons 33px high, lesson captions 3.2-4.4:1; has `#sndBtn`; save prefix `physicsLab_`; already respects reduced motion; no `resize` listener on its canvas (add one only if clearly safe).
- tower-time: on desktop the game is a 392px column (31% of a 1280 window); ⏸ 36x31, 🔊 41x31; no saves (add `towerTime`: best score/stars); has pause + sound.
- final-approach: HUD text down to 8.8px (9 elements <12px), 🔊 35x25, FLAPS 112x37 and VIEW 146x37 buttons; saves key `finalApproach`; has `#sndBtn`; rendering/3D code is OFF LIMITS (the lead handles graphics): UI/CSS/targets only.
- earthops-game: see its own brief.

## Report back (short, structured)
Per game: files changed; new storage keys (name + shape) or "none"; what you fixed per A-H; what you deliberately skipped and why; anything you want the lead to test visually; any kit change you need. Be honest about uncertainty.
