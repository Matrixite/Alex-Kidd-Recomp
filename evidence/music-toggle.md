# In-game music shortcut

Press M during stage gameplay or Janken to toggle the existing Original /
Remixed music selection. F10 and L3 retain their graphics controls. Modified
key combinations and keyboard repeats do not toggle music; title, story,
Options, Game Over, and runtime-overlay input are gated out.

The existing presentation event hook forwards M to a separate music handler.
This reuses all four runner event drains and their runtime-menu gate without
changing vendor code or graphics bindings. The handler calls the same audio
selection function as Options, so the menu and shortcut share one state.
Both soundtrack clocks continue advancing and the existing 40 ms crossfade
applies. The launch shortcut still determines the initial soundtrack.

## Verification scope

The new native test covers all raw scene values, both selection states,
keyboard repeats/releases, modifiers, the runtime-menu gate, and unchanged
handling of F10/L3. The scripted replay presses M on the title and twice in
gameplay, then exercises F10 and L3. It compares captured audio segments with
original/remixed reference runs and requires unchanged guest RAM, rendered
images, and sound commands. This uses SDL-queued input; physical keyboard or
controller testing is not claimed.

Before implementation the replay failed because no music switch was logged.

## Results

- Release build and all 14 native checks passed.
- Music shortcut replay, existing Options music replay, and event-drain check passed.
- The same music/graphics independence replay passed against the packaged executable.
- Release verification passed for 358 file hashes and a launch from another directory.
- Fullscreen, linear filtering, and adaptive widescreen settings were restored.
- Executable SHA-256: `01a7375b74b5941ef644544dabaa8a1001b22599c38961a52558d05ebac6e35e`.
