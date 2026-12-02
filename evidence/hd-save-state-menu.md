# HD save-state browser

The F7 nine-slot browser now uses the existing HD glyph atlas, gold borders,
teal panels and dimmed title artwork. The selected slot has a brighter frame,
fill and pointer. All nine cards remain visible across standard, widescreen
and portrait windows. Existing thumbnail data is displayed without changing
the saved format; slots without previews retain a text placeholder.

`ak_present_save_states` replaces only the save browser's presentation in HD.
Original graphics and the rewind browser retain their existing rendering.
Read-only slot/thumbnail/status accessors and the rendering call are recorded
in `tools/patch-engine.mjs`; running that patch again succeeds unchanged.

The native menu still owns navigation, save/load requests, input blocking and
pausing. Saving/loading remain disabled by the existing game specification.
The HD screen shows that availability and preserves native failure messages.

## Checks

- Release build succeeds; all 14 CTest checks pass.
- The new integration test first failed against the unstyled browser.
- `tests/save-state-menu.test.mjs` drives the actual hidden SDL window using
  process-targeted keyboard messages. Each run has its own executable directory,
  settings and dummy slot files, isolated from player data.
- Coverage includes slot navigation, empty/saved/no-preview/thumbnail cards,
  failed save/load, blocked F10 and Escape back to gameplay. The test compares
  full guest RAM and native framebuffer output across Original and HD.
- Screenshot review covers 640x448, 960x540 and 600x800. These are bounded
  presentation checks; successful state restoration is not claimed.
- The same four integration routes pass against the packaged executable with
  `AK_VERIFY_PACKAGE=1`.
- Release verification passes all 358 package hashes and launch from a different
  working directory. Player settings remain unchanged.

Executable SHA-256:
`43D2D98E54BC045726614EB9DBEE4BA9C3BDB9A76D4AAA99D0E1C2D719BE5817`.
