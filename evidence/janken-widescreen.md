# Adaptive HD Janken theatre

HD Janken now uses the saved `adaptive_widescreen` setting, sharing the centered
320–1024 logical-pixel canvas sizing used by round cards. This also applies to
Game Over when the ROM retains a Janken theatre. Original graphics use the
native renderer, and Widescreen Off keeps the original HD framing.

The existing painted side curtains retain their width and move to the canvas
edges. The central green backdrop and overhead valance expand. The audience
and floor strip repeat into the additional margins at their existing scale.
The original central audience strip remains aligned with the live scene.
No new assets or dependency changes are required.

Live sprites and text use the common centered offset. The prize plinth and
opaque dialogue-glyph backgrounds now use that offset too, keeping the hand,
Yes/No choices, prize, cheering figures and panels aligned. ROM state, inputs,
timing and music remain authoritative.

## Verification scope

`tests/janken-wide.test.mjs` follows the existing Town Janken input route, then
invokes the ROM Game Over initializer for the retained-theatre fixture. It
compares Off, approximately 16:9, ultrawide, and original graphics with both
settings. Captures sample introduction, No/Yes selection, revealed hands/tie
dialogue and Game Over. This is bounded coverage of the Town opponent, not
a complete playthrough or every opponent.

Checks compare guest RAM, native video and sound events, as well as centered
dialogue, choices, character colors, prize stand and audience pixels. Original
mode output must stay identical, and both HD margins must be filled. Settings
are restored in `finally`. Before implementation, the test failed because the
wide theatre still used a 1280-pixel canvas instead of 1592 pixels.
An ignored `build/janken-wide[-package]-settings-backup.json` recovery copy
also exists during a run in case the entire test process is terminated.

Test windows use half-sized output so the desktop does not clamp an oversized
ultrawide window. Dialogue, choices, plinth, audience and Game Over pixels match
exactly after centering. Character-edge samples allow one color-channel level
of variation, measured where nearly opaque artwork blends with the expanded
green backdrop. The 16:9 and ultrawide choice screens were visually inspected.
`tools/verify-janken-package.mjs` now runs this portable test directly, replacing
its old comparison against a fixed-width source screenshot.

## Final results

- Release build succeeded; all 12 native CTest checks passed.
- The portable Janken test passed all five routes, including full RAM, native
  video and audio-event comparisons, both hand positions and Game Over.
- The portable round-card widescreen regression test also passed.
- Release verification checked all 356 hashes and launched from another directory.
- Final settings were checked after testing: fullscreen and adaptive widescreen
  enabled, smoothing enabled, and temporary test settings removed.
- Source and portable executable SHA-256 hashes match:
  `09B644EF7F1C408793F8327EF7B63736C13858998513EC58787C54C516B5B7D5`.
