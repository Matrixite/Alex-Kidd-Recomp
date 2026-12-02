# Corrected onigiri

`source.png` was generated with the built-in OpenAI image generation tool on
2026-10-28. References: the six original ROM poses decoded using the existing
sprite metadata and common palette row 1, and the supplied
`hd-sprites/hd/objects-common.png` as the style reference.

Prompt: Create a corrected HD cartoon game sprite sheet for six onigiri rice-ball
animation frames. Preserve each reference orientation. Black regions are solid
opaque seaweed and outline, never holes; white regions are solid white rice with
subtle pale cream shading. Use clean smooth cartoon linework, near-black nori
with subtle dark green highlights, and no exaggerated gold borders. One horizontal
row of six separate sprites, transparent background, generous padding. Upright
triangle with a lower central seaweed patch, its vertical flip, then the four
tilted orientations from the reference. No faces, loose rice, labels, gridlines,
ground shadows or transparency inside the rice-ball silhouette.

`tools/prepare-onigiri-assets.mjs` uses the first and third generated cells as
the two canonical shapes. The other four poses use the exact horizontal/vertical
flips encoded by the ROM, avoiding differences between separately painted poses.
It crops generation padding, resizes to each existing content rectangle and packs
`atlas.png` with `frames.json`. All six original 384px cells, pivots, visible
bounds and ROM frame identities (`$39F90`..`$39FB8`) are preserved.

The runtime asset index replaces only these six bindings. The supplied sprite
pack remains unchanged. This corrects the old hollow arrow drawings, which had
mistaken black seaweed for empty space. No gameplay or animation code changes.
