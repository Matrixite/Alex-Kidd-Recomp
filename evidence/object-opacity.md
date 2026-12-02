# Shared HD object opacity repair

The supplied object painting contains transparent pixels inside the ROM's solid
object silhouette. The previous renderer substituted that painting for the whole
native tile, allowing scenery to show through black shadows on bounce blocks and
other shared objects. Original black is a nonzero palette index, so treating it
as empty loses visible geometry.

`nativeTile` now draws the live native tile first, then overlays the matched HD
painting. Native palette index zero remains transparent. Both passes use the
same flip and blend mode, including the sprite layer's priority-erasure pass.
Pattern matching, gameplay state and source artwork are unchanged. The shared
path applies to matched object tiles throughout the rounds.

The ordinary-input Game Over route reaches three blue bounce blocks at frame
3200. Their right-hand black shadows at native x=199,215,231 and y=54..57 used
to expose different foliage colors (green channel 71..206). With the fix all
three copies render identical near-black HD shading (maximum channel 15).
The regression checks dark shading and independence from the scenery behind
each copy, while retaining RAM/native framebuffer parity and HD coverage checks.
The initial exact-black assertion correctly exposed the original bug but also
rejected intentional HD shading; the final assertion permits that shading.

Visual inspection covers the round-one route. Asset coverage checks enumerate
all 11 rounds; this is not a claim of manually playing every round.
