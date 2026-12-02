# HD Game Over lettering

The normal stage Game Over screen draws dialogue onto the scrolling foreground
plane. The renderer now recognizes complete live 16x16 glyphs there using the
same ROM-font matcher and gold atlas as Janken dialogue, menus and currency.
It retains the native capitalization, spacing, black panel, border, palette
brightness, plane priority and scroll alignment. No simulation or timing changes.
Unknown or incomplete glyphs retain the native rendering.

The change is gated to Game Over (`C141 == AC`) on the foreground plane.
Janken's version already uses the matching HD window-text path. Original
graphics mode still bypasses the HD renderer.

Validation:

- The ordinary-input Game Over route failed the new gold-letter assertion on
  the previous build and passes after the change. Each of the eight visible
  letters is checked; the space remains blank and native white text is absent.
- Native panel pixels outside the lettering remain identical. Guest RAM and
  native framebuffer match original mode, and the return to title is preserved.
- A separate fixture reaches the real Janken theatre, then invokes the native
  Game Over initializer via `C141=2C`. It verifies the same central lettering,
  panel and guest-state parity. This is not a natural losing Janken playthrough.
- The portable build is compared byte-for-byte with the internal 1280x896 HD
  captures for both contexts. Native unit tests and the ordinary gameplay
  rendering test also pass.
