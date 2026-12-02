# HD title: one Start press

## Behavior

During the HD title animation, the first Genesis Start edge immediately opens
Start/Options. Holding Start does not confirm the highlighted choice. A fresh
press confirms Start or Options. Original graphics retains its native sequence.
The same rule applies after returning from Options. Keyboard/controller bindings
and the graphics and music shortcuts are unchanged.

## Implementation

The title dispatcher calls `$6E26` while `$C150 == $FFFF`. Its native Start
handler settles title actors with `$7522` and returns without opening choices.
The HD-only entry hook runs that same actor setup followed by the native menu
initializer `$6ED0`, then returns. It uses the existing Start edge at `$C145`
and checks the live graphics mode and title scene `$84`.

This preserves the menu initialization, navigation, and confirmation routines;
it does not fake a renderer-only selection. `game/game.toml` registers the hook
for both compiled and interpreted execution.

## Verification

- The new `tests/title-start.test.mjs` failed before the change: first Start
  left `$C150 == 356` instead of `$FFFE`.
- After building, all eight routes passed: HD/Original, compiled/interpreted,
  Start/Options confirmation. Captures verify the menu within five frames,
  retention through a 60-frame hold, and successful confirmation after release.
- All 14 CTest checks passed.
- Graphics options, music options, item selection, Options navigation, title
  sizing, widescreen objects, and the three display-shape widescreen routes
  passed. Full RAM/native-output comparisons remain in the relevant tests;
  the Options test explicitly checks the intentionally different title state.
- Inspected `evidence/captures/title-start/hd-0-options/205.png`: the HD title
  displays the live Start/Options panel immediately.
- Packaged with `tools/package.ps1 -SkipBuild`; all eight title routes also
  passed with `AK_VERIFY_PACKAGE=1`. `tools/verify-release.ps1` verified all
  358 file hashes and launched the package from a different directory.

Early-title fixtures omit the now-unnecessary HD Start press. Original fixture
inputs remain intact. This is bounded title/menu testing, not a full playthrough.

Executable SHA-256:
`8784B209FB3194BD9E2AAA4728262C0F2CFF6444F927AD13AC2661F6F784ACB2`.
