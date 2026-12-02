# Janken theatre background

`theatre-hd.png` is a generated supplemental background for the Janken room,
which is excluded from the supplied round-map pack. The original workspace
assets are unchanged. Tool: OpenAI built-in image generation, imagegen skill.
Output: 1499 × 1049 opaque PNG.
SHA-256: `20a4f296a93d71276a330372205e8a9a81d1d032c6ceaec25d938d9593fd7ddd`.

References: the European Rev A ROM's live Janken room at frame 7000 of
`tests/scenarios/town-janken.json`, and `hd-sprites/hd/enemies-stage1.png`
for the supplied cartoon style.

Prompt brief: create a clean HD 2D theatre background matching the native
320 × 224 composition; smooth cartoon shading; narrow purple velvet side
curtains, a red/pink scalloped valance with gold ropes, a muted emerald green
backdrop, floor aligned with native y=176, warm footlights and an animal
audience along the bottom. Remove all text, UI, foreground characters and
central decorations. Keep the image opaque.

At runtime the two background strips align its floor to y=704 in the
1280 × 896 output. A shaded prize plinth is drawn separately. Alex, opponents,
cheering figures and hand choices use the supplied HD sprite atlases and
live ROM animation records. The pendant reuses the supplied collectible art
at the larger prize-display size. Original dialogue, prompts and currency
remain live native graphics. The static audience sprite record is suppressed
only after its exact SAT pieces match, because that audience is painted in
this background.

The generated art is a local supplemental asset; no claim is made that it is
an original game asset or part of the user's supplied remaster pack.
