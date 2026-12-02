# HD Janken reaction sprites

`reaction-components-hd.png` was generated with the built-in OpenAI imagegen
tool on 19 November 2026. References were a live Janken loss screenshot and
an extracted sheet of the original reaction frames. The supplied sprite pack
is unchanged.

Generation brief: transparent square component sheet, two columns by three
rows; clean dark outlines and smooth shaded cartoon art matching the remaster.
Top row: a black, bell-shaped cast-iron weight with a small top knob, flat base
and white reflection along its left edge; isolated white oval eyes looking
left. Middle row: a red shoe pointing left and a red shoe kicking up toward
the right. Bottom row: small and large pale cartoon impact puffs. No labels,
grid lines, background, extra characters, or shadows outside the objects.

`tools/prepare-janken-reactions.mjs` crops the six transparent components and
assembles eleven frames at four times the original sprite dimensions. It uses
the ROM's component positions and horizontal flips, with the eyes fitted to
the weight's face. The atlas and bindings are reproducible from the retained
source PNG. Alpha compositing preserves the opaque black body beneath the eyes.

`reactions.json` maps frames `$3A1C2`, `$3A1E4`, `$3A1F6`, `$3A208`, `$3A21A`,
`$3A22C`, `$3A258`, `$3A264`, `$3A276`, `$3A296`, and `$3A2AC`. The renderer
replaces only complete matching native sprite groups, keeping live anchors,
visibility, animation timing, and priority. Original graphics retain ROM art.

