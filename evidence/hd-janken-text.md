# HD Janken lettering — 26 October 2026

Janken dialogue, money digits/yen and the blinking PUSH prompt use the existing
smooth gold story/menu font. The wording, positions, page changes, results,
counter values and blink timing remain controlled by the ROM. Original
graphics mode continues to use the native renderer.

Dialogue tile numbers are reused for successive characters, so the renderer
matches each live 16×16 shape against the ROM's 70 nonblank character shapes.
Matching includes quadrant flips, complete four-tile uploads, palette/priority
agreement and the dialogue's opaque background. Unknown or incomplete shapes
fall back to the native tiles. This avoids replaying a separate transcription
or showing future text early.

Counter sprites contain one or two 16×16 characters at relocated tile indices.
The renderer decodes the hardware dimensions independently of the high size
flag, matches each cell and retains sprite ordering and transparency. The
small PUSH sprite has a separate exact match against the original font at
ROM `$C9EA`, and is replaced only while that sprite is present.

Atlas cell 11 now contains the yen symbol. Pixel comparison confirmed that
every other atlas cell is unchanged, so story/menu lettering is unaffected.
The same installed Windows font and deterministic vector rasterization tool
produce the atlas; no new font dependency is required at runtime.

Checks:

- Native tests cover all 70 dialogue characters, punctuation, quadrant flips,
  malformed tile groups, unsupported colors, relocated/packed counter digits,
  yen and PUSH matching/fallback.
- `node --test tests/janken.test.mjs` compares original/HD guest RAM, native
  framebuffer and audio events along the 8,602-frame Janken route. It checks
  gold dialogue, removal of the white native counter and the PUSH blink at
  frames 7,000, 7,300 and 7,600.
- The dialogue appearance assertion failed on the previous build. The first
  counter implementation left 5,712 native white pixels; the regression now
  requires fewer than 100 in that region.
- `node tools/verify-janken-package.mjs` compares the portable build's final
  HD image with the tested source build, and captures introduction, selection,
  prompt-off, gameplay and tie-result frames for visual review.

This route covers one Janken opponent; the replacement operates on the shared
live font for all opponents. Logs are in `evidence/captures/janken-text`, and
the final build hash/results are recorded in `janken-text-package.json`.
