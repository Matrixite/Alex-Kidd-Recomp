# HD stage objects

The main source is the user's existing
`remaster-maps/source/generated/town-atlas.png`: ornate red/gold and dark/gold
chests, blue/red orb platforms, gold and cracked columns, jar and metal corner.
That supplied file is unchanged. `tools/prepare-object-assets.mjs` registers
its grid, packs the needed 8px-source tiles at 4×, applies the original source
transparency masks and adds filtering gutters. Hashes and source labels are
in `manifest.json`. `atlas.png` is the derived runtime texture.

Two supplemental transparent sheets were generated with the built-in OpenAI
image generation tool (imagegen skill), using extracted original sprites as
shape references and the supplied town atlas as the style reference:

- `supplemental-source.png`: cloud platform, brown/gold pillar segment and
  cracked pale block. Original reference: `build/extra-objects-reference.png`.
- `platforms-source.png`: wide and small blue-white clouds, brown/gold slab,
  three-log platform and pale cracked slab. Original reference:
  `build/platform-cloud-reference.png`.

Prompt 1: Create a transparent sheet with exactly three isolated sprites in
one row, smooth illustrated cartoon shading matching the supplied town atlas.
Left: pale cream two-lobed cloud platform with central notch and 2:1 silhouette.
Middle: square cut from a vertical brown/golden cylindrical pillar, bright on
the left and dark on the right, flat cut edges and no cap or base. Right:
square silver-gray cracked block with branching gray cracks. Front-facing,
no perspective, labels, scenery, shadows outside the objects or pixelation.

Prompt 2: Create a transparent sheet with exactly five separate sprites in
one row, matching the original reference order, silhouettes and the supplied
town atlas's smooth cartoon shading. Wide low blue-white cloud 3:1; smaller
blue-white cloud 2:1; brown/gold slab with thin left lip 3:1; exactly three round
log ends with concentric warm brown rings joined by dark timber 3:1; pale gray
rectangular cracked platform 3:1. Front-facing, consistent baselines, generous
transparent gaps, no text, extra props, ground shadows or perspective faces.

Registration is deterministic asset assembly. Repeated source patterns share
art, flipped tiles are canonicalized and original masks preserve gameplay
silhouettes. The runtime checks all 32 source bytes and palette index before
substituting, so removed or changed objects cannot inherit stale closed-chest
art. All used interactive block IDs in both planes of all 11 rounds are covered;
moving platform records and shared clouds are also bound. This is not a claim
that every HUD glyph, cutscene or unmapped prize has been remastered.

The renderer draws each matched tile's live native silhouette beneath its HD
painting. This restores solid black borders/shadows where the supplied painting
has transparent gaps (including the blue/red bounce blocks and metal corners).
Only nonzero source palette indices are opaque; genuine transparent pixels stay
transparent. Both passes use the same flips and sprite priority blend, and the
underlay follows the live palette. The HD artwork and its source files are unchanged.

Cloud source bank: ROM SegaRD data at `$1824A`, loaded into VRAM `$8C00` by the
shared load table at `$3FCE`. Its 640 decoded bytes matched a live runtime capture.
Moving platform records: `$3A15C`, `$3A168`, `$3A188`, plus the red-orb records
`$3A194`/`$3A1A0` using the shared object art.
