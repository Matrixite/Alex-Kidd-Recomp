# HD stage objects — 24 October 2026

Interactive map objects previously used original tiles because they were
excluded from the static HD maps. The renderer now substitutes HD artwork
using the live tile's full 32-byte pattern and palette identity. This applies
to both map planes and native sprite fallback, including moving platforms.
Changed or cleared patterns reject the replacement instead of leaving stale
closed-chest artwork. Existing flips, priority and sprite blending are retained.

The supplied town atlas provides chests, orb platforms, columns, jars and metal
pieces. Two supplemental sheets provide missing clouds, pillar/block variants
and moving platforms in the same illustrated style. Source hashes and prompts
are recorded in `../runtime-assets/objects/PROVENANCE.md` and `manifest.json`.

The atlas covers 108 nonempty tile identities. Independent coverage checks
reconstruct each round's graphics bank and inspect every used interactive block
in both planes of all 11 rounds, as well as cloud and moving-platform records.
Tests also check source transparency, deterministic output, wrong palettes,
changed/cleared tile data and relocated banks. An ordinary-input Game Over
route verifies HD chests and platforms, unchanged guest RAM/native framebuffer,
and preservation of the live message and return to title.

The in-game chest test failed before implementation. A focused independent
review found that fixed source-sheet crop boundaries clipped moving platforms.
The new coverage assertion failed on that artwork; detecting transparent gaps
fixed the crops. The reviewer then independently measured at least 96.9%
opaque-area coverage across the three moving-platform types. No further review
findings were reported. All 13 Node regressions and seven native tests pass.

Controlled round-load fixtures check reference state and generate screenshots;
they are not complete level playthroughs. Unknown scenes, HUD, dialogue and
unmapped prize graphics retain the documented original fallback. Full-game
acceptance remains tracked in `coverage.json`.
