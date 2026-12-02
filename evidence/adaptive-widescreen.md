# Adaptive widescreen

Graphics now has a Widescreen On/Off row. Apply persists `adaptive_widescreen` in
the executable's settings.ini; its default is On. Back discards draft changes.
This setting is independent of the runner's unrelated widescreen hooks.

For HD gameplay and retained gameplay backgrounds, the renderer derives its
horizontal field of view from the current output aspect ratio. Height stays 224
logical pixels, with four-times-resolution render targets. Width is bounded by
320..1024 logical pixels and the supplied map width. Window resizing/fullscreen
changes recreate the target and sprite priority layers as necessary. The original
320-pixel area is shifted within the wider canvas to respect map edges. Uniform
final scaling preserves proportions; tall windows retain the original view.

Live VRAM remains authoritative in the original viewport. Outside it, full map
tiles and HD chunks supply scenery; observed tile changes override the source map
so cleared blocks remain cleared after leaving the viewport. This history survives
pause/Janken and resets on title, round card, stage initialization or round change.
Existing SAT sprites can render outside the original viewport, but no ROM object
activation rules, physics or gameplay state are changed.

Original graphics and fixed-layout story/menu scenes keep their existing view.
Later changes made the HD title fill the window independently, and added
option-controlled wide round cards and Janken theatres (see `hd-round-start.md`
and `janken-widescreen.md`). Stage margins cannot invent artwork beyond the authored map;
vertical rooms may expose empty map space. Offscreen objects still activate at
the original boundaries. Changes made while using original graphics are not
recorded by the HD tile-history tracker until they reenter its live viewport.

## Verification

- The new wide-view integration test failed on the previous executable because
  the old right border remained unfilled.
- 16:9 and 21:9 On/Off comparisons pass. The original internal 1280×896 image is
  pixel-identical inside the expanded image, and paired guest RAM is identical.
- Stage-load fixtures for all 11 rounds pass with identical original core pixels
  and guest RAM in Off/On runs. These are bounded loads/movement, not playthroughs.
- Native checks pass 12/12, including edge clamping, tall/ultrawide/invalid output
  dimensions and tile-history behavior through pause, Janken and round resets.
- Graphics settings, F10/L3 gameplay gating, both Options navigation tests and
  adaptive view integration pass (5 tests). Original graphics produce identical
  output with the Widescreen setting On and Off.
- Visually inspected 16:9/21:9 Town, the vertical Round 9 fixture, and the new
  Graphics row. Values, selection and footer fit the existing menu design.
- Output captures now read the full window: the previous helper read only the SDL
  logical viewport into the beginning of a full-window buffer, misplacing borders.
- Independent static review found no blocking defects. Its minor duplicate-save
  finding was corrected; two consecutive runtime patch runs produce identical
  configuration source, and the settings test asserts a single width entry.
- Packaged all-round fixtures also pass (11/11). After the settings cleanup,
  final-package aspect/original invariance and settings tests pass again; the
  Graphics menu also passes in original graphics with interpreted execution.
  Release verification passes all 356 hashes and a 600-frame launch from another
  working directory. Test runs restore the user's previous settings file.

Captures and runtime logs are under `evidence/captures/widescreen*`; generated
images/logs are excluded from Git.
