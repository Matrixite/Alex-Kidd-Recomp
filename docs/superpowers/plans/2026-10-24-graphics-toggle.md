# Live graphics toggle implementation plan

> Execute inline using superpowers:executing-plans, within the approved Windows remaster project.

**Goal:** F10 and controller L3 switch between original and HD graphics during play without restarting, pausing or changing audio/game state.

**Architecture:** Presentation-owned session state starts from AK_VIDEO. Consume F10/L3 host events before runtime-menu handling; suppress key repeats and duplicate held-controller presses. The renderer selects HD or its existing original fallback each frame and clears cached actor history while original mode is active. Keep launcher shortcuts as initial-mode choices.

**Tech stack:** Existing C++17/SDL2 renderer, pinned runner patches, Node integration tests.

**Spec:** User's request for a key/button that switches at any time. Chosen controls are unused by default: F10 and left-stick click. No persistent setting or soundtrack changes.

- [x] Add host input/capture test plumbing and demonstrate a failing live-toggle integration test.
- [x] Implement session mode and event handling; test repeats, releases, disconnects and both initial modes.
- [x] Verify actual output switches in title/story/gameplay and game-over routes, with identical guest RAM/native video.
- [x] Run regressions, focused review, update controls/documentation and verify the refreshed portable build.

Review focus: held-button repeat, runtime-menu event consumption, launch in original mode then switch to HD, actor history after switching, and no gameplay/audio resets. Physical-controller hardware remains separate from synthesized SDL-event coverage.
