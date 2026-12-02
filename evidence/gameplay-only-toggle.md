# Gameplay-only graphics switch — 26 October 2026

F10 and controller left-stick click (L3) now change graphics only in active
stage gameplay (raw ROM scene 0x88) and Janken matches (0x94). Title (0x84),
Options (0xA8), the opening story at ROM 0x03A2C2–0x03A4BF (scene 0xA0),
attract demo, Game Over and other ROM screens reject the switch. The current
mode is retained; it is not automatically changed on scene transitions.

The raw scene is used because the renderer classifies Game Over as gameplay
to retain HD scenery. Blocked inputs are consumed and controller releases are
still tracked, including releases in host modal/debug event drains. The host
passes a separate eligibility flag, preventing switches in save/rewind menus,
while opening them, and in the optional runtime menu. This build does not
compile the optional runtime menu; its guard and modal wiring have structural
coverage rather than a full UI automation run.

The Options help no longer advertises F10. Native tests cover every scene
value, blocked keyboard repeats, blocked controller holds across scene
changes, releases, disconnects and focus loss. SDL integration compares both
initial modes with fixed original/HD baselines during gameplay, title, story,
Game Over and return to title. Options integration checks ignored switches
and unchanged settings/navigation. RAM, native framebuffer and audio command
comparisons ensure the presentation controls do not alter guest execution.

Physical controller hardware has not been tested; L3 coverage injects SDL
controller events. Janken eligibility is covered by the scene-policy unit
test rather than a new full Janken route.

Reproduce with:

- `ctest --test-dir build/native --output-on-failure`
- `node --test tests/graphics-toggle*.test.mjs`
- `node tools/verify-graphics-toggle-package.mjs`
- `node tools/verify-options-package.mjs`
- `./tools/verify-release.ps1`

Logs are under `evidence/captures/gameplay-toggle`. The package executable
hash and graphics comparisons are recorded in `graphics-toggle-package.json`.

Verified: 10/10 native tests, both graphics tests, the packaged graphics
regression and both packaged Options tests passed. All 350 package hashes
matched and the packaged launcher ran successfully from another directory.
The engine patch also passed an idempotent rerun. Independent code review
found no remaining issue after adding the host-menu eligibility flag.
