# HD title options implementation plan

> Use superpowers:executing-plans to implement this plan task by task.

Goal: expose the ROM's Start/Options selection on the supplied HD title, and render its live options screens in the existing gold HD type style. Preserve native settings and controls, including the graphics toggle.

- [x] Add a scripted regression for opening and remaining in Options. Compare with the local reference capture. Correct the observed pending interrupt at the options initialization unmask in the game adapter, without changing guest input.
- [x] Decode the live options text/cursor and render it with the existing HD glyph atlas and matching panels. Overlay native Start/Options selection on the title image. Exercise submenus and settings through actual inputs.
- [x] Run native and integration checks, inspect captures, obtain focused code review, update controls/evidence and rebuild/verify the portable package.

Files: game/game.toml and runtime_adapter.c own the audited timing hook; presentation/options_menu.h and hd_renderer.cpp own read-only presentation; tests/options-menu.test.mjs owns end-to-end inputs and output checks. No ROM or supplied image edits.

Execution ledger:

- Runtime regression failed with title scene 84 instead of Options A8. Scoped pending-IRQ service at 606E passed; both compiled and interpreted execution also accept ten-frame held Start.
- HD capture regression failed while Options used native fallback, then passed with the new renderer. Inputs exercise all submenu types, settings, sound playback, return to title and game start.
- Ruling: preserve original title/input flow and decode live VRAM instead of duplicating setting logic. This also preserves transient No Credits text and Sound Test's distinct Exit behavior.
- Reference: 31 checkpoints matched all nine selected scene/menu/settings fields. Input route needed the original third Start press after skipping the returning title animation; corrected the test rather than the game.
- Fresh-context review found no blocking issues. Its two minor suggestions are addressed by validating the remaining border edges and checking actual runtime VRAM through the C++ decoder. Malformed-edge regression failed before the validation fix.
- Final verification: 10 native CTests and 19 Node tests passed; after the final border change, all 10 CTests and both options integration tests passed again. The portable build passed both options tests, 350 file hashes and launch from another directory. Final packaged title, sound and Janken-selection captures were inspected.
