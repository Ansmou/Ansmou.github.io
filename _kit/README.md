# Little Machines kit

Shared, kid-friendly basics for the single-file games: a "Home" button that asks first, global mute and
pause-when-hidden, no accidental text selection, a focus ring, reduced-motion support, screen-reader names for
emoji buttons, share-preview tags, and a one-time safety copy of each game's saved data.

This folder starts with `_`, so GitHub Pages (Jekyll) does not publish it.

* `lm-kit.js`, `lm-kit.css` - the shared code. It never renames, rewrites or deletes a game's saved data.
* `games.d/<game>.json` - per-game settings (mute button?, save keys, description, theme colour...).
* `fixes/<game>.css` - per-game style fixes (tap sizes, text sizes, contrast, layouts), loaded after the game's own CSS.
* `apply_kit.py <game> ...` - injects/refreshes the kit in `<game>/index.html` (idempotent; edit `ROOT` at the top first).
* `check_js.py <game> ...` - syntax-checks a game's inline scripts with node.
* `RULES-and-checklist.md` - the data-safety rules and the per-game checklist used for this polish pass.

New storage keys added by this pass (all additive): `diggerDock`, `excavatorPro`, `airportAdventure`, `towerTime`,
plus the kit's `lmLast` (last game opened), `lmMute` (mute choice) and `<key>_backup_v1` (one-time safety copies).
