# HD round-start cards

The ROM's round-start state (`$C141 = $B0`) previously fell back to native video.
It now has its own presentation classification, retaining the normal actor
list so Alex uses the existing live sprite matching and HD atlas.

The card uses the established teal panel, gold font and dimmed title artwork.
Stage names and spare-life digits are recognized from live plane-A font pixels;
the renderer does not hard-code English stage names or derive the life count
from a separate counter. Each native rice-ball map pattern is replaced with the
existing corrected HD onigiri artwork. Font and video-mode guards avoid drawing
over an uninitialized card. The graphics switch remains restricted to
gameplay/Janken.

## Verification

`tests/round-start.test.mjs` first failed because the card never entered the HD
renderer. With the change, paired original/HD runs pass for rounds 1, 2 and 11.
Round 1 follows normal start input; later rounds explicitly invoke the ROM's
card initializer after gameplay. These are bounded presentation fixtures, not
a complete playthrough.

The test checks HD title lettering, detailed rice-ball icons, Alex and lives,
and compares full guest RAM and native video between modes. It also checks that
both modes reach gameplay at the same frame. Settings are restored in `finally`.
The Rookietown and Sky Castle captures were visually inspected, including all
eleven progress markers on the final card.

Final checks passed: all 12 CTest checks, both Game Over regression tests, and
the round-card integration test. After packaging, the same round-card test
passed against the portable executable. `tools/verify-release.ps1` verified
356 hashes and launched successfully from another working directory.
The build and portable executable SHA-256 hashes both equal
`99CD06791E282B7E7674BF3F9B436D8EE12550954731E3072386A21BB69E4612`.

## Adaptive widescreen follow-up

Round cards now follow the saved `adaptive_widescreen` option. The background
and panel expand to the output aspect ratio (using the same 320–1024 logical
width bounds as gameplay), with the live text, markers, Alex and counter shifted
together to the center. Their scale stays unchanged. Off retains the original
card proportions; original graphics remain unaffected.

`tests/round-start-wide.test.mjs` covers On at 16:9, ultrawide and 4:3, Off at
16:9, and both settings in original mode. It compares centered artwork pixels,
native video, guest RAM, gameplay-transition state, side-margin coverage and
original-mode output. The initial run failed at the expected missing expansion
(1280-pixel canvas instead of 1592).

Both round-card integration tests passed after rebuilding. The widescreen test
also passed against the packaged executable, and the ultrawide output was
visually inspected. Release verification passed all 356 hashes and the launch
check. Build and package SHA-256 hashes match:
`CADCBBA6CF97F09C000949E120F8316C71D1B08D53CC38FEE1281C0B2AF3D510`.
