# HD item selection artwork

`icons-hd.png` was generated on 2026-10-29 with the built-in image generation
tool. It is a single transparent 4-column, 2-row inventory atlas, 1774x887.
The renderer partitions the actual image dimensions; no resampling or background
removal was applied to the saved source.

References: the original ROM's Pick One screen captured at
`evidence/captures/item-select/native.png`, and the workspace's existing
`hd-sprites/hd/objects-common.png` for visual style. The original files remain
unchanged. The runtime also reuses the existing HD Janken pointing hand and
gold text atlas.

Generation prompt:

Create a single game-ready HD inventory icon atlas. Reference 1 is the original
Alex Kidd 'Pick one' menu: preserve the identity, silhouette, colors and ordering
of its eight items. Reference 2 is the existing HD game sprite style to match:
charming colorful hand-painted cartoon rendering, clean dark contours, polished
shading and bright highlights. OUTPUT ONLY ONE TRANSPARENT SPRITE SHEET, 4 equal
columns by 2 equal rows, overall canvas 1536x768, each cell 384x384. No background,
UI, cards, text, numerals, cursor, shadows outside objects or dividing lines.
One centered isolated icon per cell with at least 55 px clear transparent padding
around each, all entirely contained in own cell. Row1: (1) front-facing cute Alex
Kidd in red outfit, large ears, brown hair, yellow boots, based on first reference,
(2) golden yellow POWER BRACELET/cuff with green interior and silver side details,
diagonal oval opening exactly as reference, (3) compact blue toy-like motorcycle
facing left with two black wheels, (4) small pedal flying vehicle with large
upright white/green/pink triangular sail and blue/red tiny chassis, matching
reference. Row2: (1) upright brown pogo stick with blue horizontal handles and
metal white spring at base, (2) thin upright red/brown magic cane with round red
gemstone top in gold rim, (3) flowing blue/teal invisibility cloak with gold collar
and white/silver inner fabric, (4) oval gold chain necklace with small blue
triangular pendant. Avoid adding any other objects. These are inventory item
icons, not scenery. Crisp detailed HD edges, transparent alpha.

The generated motorcycle includes red bodywork and the cane has a curved head;
the original ordering and recognizable item identities are retained.
