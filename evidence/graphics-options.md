# Graphics submenu

The title Options menu now has Graphics below Music. It offers window resolution,
desktop fullscreen/windowed display, and sharp/smooth final-image filtering.
Apply changes the SDL window and textures without restarting and saves the video
configuration beside the executable. Back discards unapplied choices. Enter/Start
retains the original exit-to-title behavior. Keyboard and controller use the
existing remapped Genesis input edges.

The submenu is host-owned and consumes its input before the native Options
handlers. It is available in original and HD modes; the gameplay-only rule for
switching original/HD artwork remains unchanged. Resolution presets fit the
current monitor's usable area, with allowance for window decorations. Fullscreen
uses the existing desktop mode. Custom window dimensions persist alongside the
runner's video settings; the existing runtime window-scale control clears them.

## Verification

- Before rebuilding, the new integration test failed because the old executable
  did not apply graphics settings.
- The rebuilt executable passes `tests/graphics-options.test.mjs`: enter Graphics,
  select 800×600, apply desktop fullscreen and sharp filtering, return to an
  800×600 window, leave Options, and restart with the saved dimensions/filter.
  Captured RAM confirms the underlying native menu remains in Options until the
  intended exit. The test restores the previous settings file afterward.
- Visually inspected the submenu captures at 640×448 and 800×600. Text, values,
  selection and Apply status are visible and the game retains its aspect ratio.
- Native CTest suite: 11/11 passed.
- Existing music, Options navigation/graphics gating and startup integration
  tests: 4/4 passed.
- Packaged Graphics integration passed in HD with compiled execution and in
  original graphics with interpreted execution. Both routes also change drafts
  after Apply and use Back, verifying that those unapplied changes are discarded.
- Release verification passed all 356 file hashes and a 600-frame launch from a
  different working directory.

Automated display checks use a hidden SDL window on the available monitor.
Physical controller input, monitor hot-plugging, and other monitor/DPI arrangements
have not been tested.
