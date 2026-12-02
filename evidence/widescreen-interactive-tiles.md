# Interactive tiles in widescreen margins

The reported missing improvement was not an outdated launch shortcut. The
`Play - Natural.cmd` package matched the tested executable, and the user's
`adaptive_widescreen` setting was enabled. The previous sprite-only fix did not
address interactive map tiles.

Normal Town gameplay exposed chests and bouncy blocks cut off at the original
screen edge. `tools/compile-assets.mjs` marks interactive cells with bit 16
(`0x10000`), keeping them out of static scenery chunks. The wider map path passed
that marker to the priority comparison: `attr >> 15` became 2 or 3, so both normal
priority passes skipped these objects.

The renderer now strips metadata from the drawing attribute while retaining it
in the source identity. Interactive cells therefore use the existing live tile
renderer and HD object atlas. Remembered cleared/changed tiles remain authoritative.

`tests/widescreen-objects.test.mjs` uses the actual Round 1 layout, without injected
actors or map edits. Before the fix, the first offscreen chest matched 0 of 3273
expected HD pixels. Afterward, the two ground chests, raised chest and three blue
bouncy blocks match their atlas artwork. Paired On/Off runs retain identical
guest RAM, native output and original-viewport pixels. The test restores settings.

Visually inspected the initial Town capture: complete chests and bouncy blocks
now appear in the previously empty right-hand margin.

## Final validation

- Rebuilt successfully with `tools/build.ps1` and packaged with
  `tools/package.ps1 -SkipBuild`.
- Source regression checks passed, including paired core rendering and RAM
  checks across all eleven rounds.
- The portable package passed all three targeted widescreen tests; the eleven
  round fixture was skipped on this repeat because it had passed on the source build.
- `tools/verify-release.ps1` verified all 356 hashes and launched successfully
  from another working directory.
- Source and packaged executable SHA-256 hashes match:
  `52C2F0B20589E4975C097C7B44E99566E7D0C6372ACF753D757072DEA1326204`.

Coverage is bounded to these fixtures and the inspected Town capture, not a
complete playthrough.
