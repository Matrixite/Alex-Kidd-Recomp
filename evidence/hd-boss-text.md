# HD end-of-level Janken dialogue

The level-ending challenges keep gameplay scene `$88` and draw their dialogue
on the scrolling foreground plane. That path previously applied the HD font
only to Game Over. Shop Janken uses a separate window-plane renderer, so its
existing font replacement did not cover these messages.

The foreground renderer now recognizes complete live dialogue glyphs while
`$C391` indicates an active message, retaining the original panel, palette,
priority, position, and page timing. It uses the existing gold font atlas.
The matching PUSH prompt is also replaced during level dialogue. Temporary
panels are excluded from the world-tile history used for widescreen margins.
No ROM, simulation, control, or audio behavior changed.

## Coverage

`tests/boss-text.test.mjs` loads rounds 5, 6, 8, and 11, then places each
round's challenge actor in the initial viewport: types `$19`, `$21`, `$29`,
and `$38`. The ROM initializes the real greeting and advances to the next
page after a scripted button press. This is a presentation fixture, not a
complete traversal of each level or a test of every challenge outcome.

For each actor, original, HD, and adaptive-widescreen runs must have identical
RAM, native framebuffers, and audio command traces. Every visible white native
glyph in both sampled text lines must have gold HD pixels at the matching
position. The previous build failed with zero gold pixels for the Queen's
opening message. Normal and widescreen screenshots were inspected, including
the Queen, round 8 invitation, and Ashra's greeting.

## Validation

- Release build completed; all 14 native checks passed.
- All four challenge fixtures passed in normal and widescreen modes.
- The packaged challenge replay passed, including individual glyph checks.
- Packaged executable SHA-256:
  `3a9beb5589df75b14ea2f87d7dfba7a404bca0084bbd1e92ff521ad29ad20d66`.
- Both existing Game Over presentation regressions passed.
- Release verification passed for 358 hashes and launch from another directory.
- Fullscreen, smoothing, and adaptive widescreen package settings were preserved.
