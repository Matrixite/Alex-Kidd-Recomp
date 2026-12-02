# HD opening-story lettering

`glyphs.png` is a static glyph atlas rasterized by `tools/prepare-story-assets.ps1`
from the installed Windows Comic Sans MS Bold font using System.Drawing vector
paths. It uses a cream-to-gold fill, brown outline and transparent cell gutters.
No font binary is copied into the package and no image-generation service is
used for this lettering. The runtime uses the packaged PNG, not an installed font.

Atlas cells correspond to the ROM character codes, including curly quotation
marks, commas, apostrophes, question marks and exclamation marks. Letter spacing,
wording, line breaks and scroll position come from the original opening story
at ROM `$03A2C2` through `$03A4BF`. This range contains 33 lines including the
final blank line. The later ending text at `$03A4C0` is outside this change.

Runtime matching checks the original one-bit font expanded into live VDP tiles
and the visible name-table attributes. Rendering is limited to scene `$A0` with
the original story layout. Palette brightness controls fading; the ROM and
guest memory are read only.

On 26 October 2026, the atlas was also reused for Janken dialogue and its
money counter. Cell 11 now contains the yen sign; every other glyph is
unchanged. Janken matches live 16×16 uploaded glyph pixels against the ROM
font, including quadrant flips, so it follows changing text without a new
transcription. Dialogue uses an opaque palette-2 background; counter glyphs
keep their transparent sprite background and priority. Unknown pixels retain
the native fallback. Only HD presentation uses these replacements.
The small PUSH sprite is validated against its ROM font pixels at `$C9EA`
and rendered with the same atlas, following the sprite's live blink timing.
