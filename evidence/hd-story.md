# HD opening story — 24 October 2026

The user identified ROM `$03A2C2–$03A4BF`. Local Capstone disassembly shows
`$542A` selecting that range, `$5DD8` expanding its character/control stream
into RAM `$FF0000`, and `$5440` uploading rows to plane A. The text is the
opening story, not the ending text beginning at `$03A4C0`.

The REA connector rejected the Mega Drive ROM as an unsupported format; all
findings here come from local ROM disassembly and controlled runtime captures,
not REA evidence. The source ROM remains unchanged.

Scene `$A0` uses a 64-by-64 tile plane at `$C000`. Character `$FE` advances two
blank 16-pixel cells; `$FD,n` pads `n+1` cells; `$FF` terminates the story. There
are 33 lines including the final blank line. The first text row starts at
world y=152; subsequent lines are 24 pixels apart. The live VSRAM scroll runs
from 0 through 704. The font at `$CA3A` expands one-bit pixels into VDP palette
indices 0/1; all 196 tiles matched the frame-2000 runtime capture exactly.

The renderer reads the original character stream and live VSRAM, then draws
the HD atlas in those cells. It checks visible name-table quadrants against
the ROM table at `$D062`, verifies live font pixels and the story layout, and
uses the original palette brightness for fading. It writes no guest state.
The original-video switch and other text scenes remain on their existing paths.

The integration regression first failed because scene `$A0` had no HD capture.
It passes with unchanged guest RAM at frames 1500, 2000, 4000 and the return to
title at 5000. A separate Start-skip route also returns to title with identical
guest RAM. Original framebuffer screenshots match in both modes. The HD capture
must contain smooth shading and visibly different lettering.

Visual inspection found font descenders crossing atlas-cell boundaries. A new
transparent-gutter assertion reproduced the problem; common font metrics and
two-pixel gutters fixed it. Native checks cover glyph mapping, font mismatch,
partially visible top/bottom letters, invalid scroll and malformed padding.
Beginning and late-story captures were inspected after that fix.

A focused independent reviewer identified an incorrect bottom-clipping test
fixture, which was corrected from a fully visible letter to a letter touching
the bottom edge. The reviewer hit its usage limit before final sign-off. The
primary agent completed the final diff and visual inspection.

Atlas source and reproduction: `../runtime-assets/story/PROVENANCE.md`.
Portable verification: `../tools/verify-story-package.mjs`. Final counts and
packaged screenshot hashes are recorded in `release-report.json`.
