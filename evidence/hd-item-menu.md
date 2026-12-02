# HD Pick One item menu

The presentation adapter handles the native pause/item scene (`C141=9C`) with
the existing gold glyph atlas, teal menu panels, HD Janken selection hand and
a new transparent eight-icon inventory sheet. The native 4x2 ordering, life
counter and Exit choice are retained. HD mode also displays live equipped
markers as ON labels; original mode continues to use the native framebuffer.

ROM evidence:

- `$5576` initializes the full-screen window and item menu.
- `$56CC` and `$54BC` upload quantity digits. `itemMenuCounts` decodes their
  actual 2x2 VRAM tile attributes against `$D06A`, preserving the native
  single-digit cap and displayed update timing.
- `$5834..$5C6C` controls the selection actor at `$E140`: selection 1 is Exit,
  2 is the bracelet, and 3..8 follow the remaining selectable cards. Lives
  are a counter, not a selectable item.
- `$5C70..$5DAE` maintain four equipped markers at `$E180..$E240`; hidden or
  off-screen markers are omitted. The renderer reads these actors only.

`tests/item-menu.test.mjs` enters the real menu after the shortened startup.
The fixture seeds item ownership before opening it, then uses normal inputs
to equip the bracelet, bike, cloak and pendant, navigate to Exit, and resume
gameplay. It compares complete RAM and VRAM in original, HD and attempted
F10/L3-switch runs at seven checkpoints. It also checks the HD heading and
that graphics switches remain blocked within the menu. Before implementation,
this test failed because the menu was still the native image.

This is a controlled presentation/input test, not a playthrough collecting
every item. Artwork generation inputs and the full prompt are recorded in
`runtime-assets/item-menu/PROVENANCE.md`.

Validation on 2026-10-29: the item-menu test passes in compiled and interpreted
execution and against the portable package. The package's internal 1280x896 HD
capture matches the source capture byte for byte. All 11 native tests, three
asset tests, the gameplay rendering test and the eight-case startup test pass.
The release validates 356 hashes and launches from another working directory.
The initial and equipped-item captures were also visually inspected.

HD icon atlas SHA-256:
`6794b3827cec7a8a1f4f23ad1c07a1d3a4f13ff9326380a59f7bfd0380cbe370`.
