# Live original/HD graphics switch — 24 October 2026

Updated 26 October: switching is now restricted to gameplay. See
[gameplay-only-toggle.md](gameplay-only-toggle.md) for current behavior and checks.

F10 and controller left-stick click (L3) toggle session presentation mode.
The initial mode still comes from the selected launcher/AK_VIDEO setting.
No restart, ROM change, guest-memory write or soundtrack selection is involved.
The choice lasts until the process exits. HD-unmapped scenes retain their
existing original fallback.

SDL events are handled before the runtime menu's key filtering. Keyboard
autorepeat is ignored; controller-down duplicates are suppressed until release.
Disconnect and focus-loss events clear held-controller state. Original mode
uses the existing native renderer and clears cached HD actor history, so
switching back does not reuse actors from an earlier scene.

The regression sends F10 and L3 events through SDL's actual event queue. It
compares final renderer output with fixed HD/original baseline runs, starting
from both modes. Captures cover title, scrolling story, gameplay, Game Over
and return to title. Guest RAM and native framebuffer must remain identical.
The packaged verification also compares the recorded audio command sequences.

Before the implementation, the F10 title comparison failed. Its initial full
image diff exhausted the test reporter's memory; image assertions now compare
buffers using boolean equality and report concise failures.

Independent review found that secondary event loops could swallow an L3 release.
All four event drains now forward graphics events; the modal background also
uses the selected renderer. A regression failed before this correction and
passes after it. Review also found stale RAM artifacts could hide a failed
dump; all expected capture, RAM and audio artifacts are removed before a run.
The reviewer found no remaining concrete issue after these corrections.

The pinned runner patch was rerun successfully to check idempotence. Repeat,
release, modifiers, unrelated buttons, disconnect, focus loss and initial-mode
behavior have native unit coverage. Physical controller hardware has not been
tested; controller coverage uses synthesized SDL controller events. The modal
event wiring is inspected/tested structurally, not through a full modal UI run.

Reproduce the portable checks with `node tools/verify-graphics-toggle-package.mjs`.
Final build/test counts are recorded in `release-report.json`.
