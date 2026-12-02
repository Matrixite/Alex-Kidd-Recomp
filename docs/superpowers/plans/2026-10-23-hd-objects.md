# HD interactive objects implementation plan

> Execute inline using superpowers:executing-plans; this extends the approved Windows remaster design.

**Goal:** Give chests, platforms and interactive stage objects the supplied HD style across all rounds, preserving original behavior.

**Architecture:** Identify live VDP tile pixels and palette identities, then substitute registered HD tiles in the existing plane and native-sprite fallback paths. Match actual graphics, not just map positions, so opened/removed objects cannot leave stale artwork. Reuse the supplied town HD atlas and existing painted scenery; supplement only missing object art.

**Tech stack:** Existing C++17/SDL2/WIC renderer and Node asset preparation.

**Spec:** `../../../../WINDOWS-RECOMP-DESIGN.md` and the user's request for consistent HD objects, especially all chests and platforms.

## Constraints and review focus

- Keep the ROM and supplied asset files unchanged; write derived runtime assets inside this project.
- Preserve gameplay, tile flips, palette identity, transparency and priority.
- Do not replace cleared pixels with a cached closed chest.
- Match bank relocation between rounds, including rounds 4/5 and round 10.
- Reject changed tile graphics and unrecognized palettes rather than drawing an incorrect object.
- Keep title, Janken, Game Over and native-video mode working.

## Tasks

- [x] Audit every interactive block identity in both planes of all 11 rounds. Prepare a small registered atlas from supplied HD art, with source pixel signatures, masks, hashes and coverage metadata. Generate supplemental art only where needed.
- [x] Add failing coverage/signature tests and an in-game object comparison. Implement pixel-identity matching and HD tile draws, preserving flips and original sprite blending.
- [x] Verify objects present/removed, all-round coverage, unchanged simulation, existing presentation regressions and visual screenshots. Obtain a focused review.
- [x] Rebuild and refresh the portable package; verify hashes and an actual packaged gameplay capture. Record remaining limits explicitly.
