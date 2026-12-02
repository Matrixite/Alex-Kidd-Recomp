# HD title and options

Local evidence for European Rev A, SHA-256
`2350db9a337486a673dcc82e6ca9885dc47793759b5ca884607448bd0259a948`.
The REA connector does not support this raw Mega Drive ROM; addresses below
come from local Capstone disassembly and runtime/reference captures.

## Behavior and runtime correction

Title scene `$C141=84` selects Start with `$C150=FFFE`, Options with `FFFD`.
`$6EC8` enters scene `$28/A8`. `$6060` initializes Options. `$606A` unmasks
interrupts, then returns through `$6072/$1A6C` directly to the main dispatcher,
which masks interrupts again at `$367E`. `$5EB2` tests the Start edge to exit.

Before correction, a one-frame Start press at frame 1400 returned to the boot
screen. The same inputs kept Options open in Genesis Plus GX. Native tracing
at `$606E` showed frame 1404, SR `$2004`, edge `$80`, pending V-int 1;
the following `$5EB2` showed SR `$2700`, the same edge and the same pending IRQ.
Whole-program interpretation reproduced the failure in the shared scheduler.

The audited game hook at `$606E` services only a previously latched V-int after
the ROM unmasks it. The original IRQ handler refreshes input; no guest input,
menu setting or ROM bytes are patched and no extra interrupt is synthesized.
This keeps the correction local to the observed missed unmask interval.

## Presentation

The renderer overlays Start/Options onto the supplied title. For scene A8 it
reads both live VDP planes, preserves panel overlap, and substitutes smooth
gold glyphs and teal/gold panels. `$654E` writes alphabet tiles `$12..2B`;
`$3B8E2..3B933` define the panel borders. The actor at `$D000` supplies the
selection arrow position. Continue's No Credits message, three difficulties,
Normal/Reverse controls, all twenty sound entries, and the four Janken names
come from live text. Presentation does not write guest state.

## Verification

`tests/scenarios/options-menu.json` records the input route. The integration
test runs it in original, HD and switching modes. Captures verify actual host
output, RAM equality, native framebuffer equality and audio-command equality.
It also verifies Hard difficulty, Reverse controls and starting gameplay.

Reference run: `build/reference_capture.exe` with Genesis Plus GX, PAL, 4502
frames and the same scenario translated to button masks. At frames 1500..4500
in steps of 100, these byte fields matched in all 31 comparisons:
`C141 D024 D030 D032 D034 D036 D038 FE06 FE1C`. Reference RAM is word-swapped
before comparison. This is sampled state parity, not whole-machine parity.

Native and reference screenshots were inspected for main menu, No Credits,
difficulty, controls, Sound Test and Janken selection. `options_menu_test`
checks panel recognition, text mapping, palette filtering, incomplete borders,
and every main-menu label decoded from an actual runtime VRAM dump. Separate
held-Start cases verify both compiled and whole-program interpreted execution.
`node tools/verify-options-package.mjs` repeats the menu route using the portable
executable and assets from another working directory.

Not covered: a physical controller, successful paid Continue, all four complete
Janken practice matches, or a complete start-to-ending playthrough.
