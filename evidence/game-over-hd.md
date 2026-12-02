# Game Over presentation fix — 23 October 2026

The user clarified that the fallback occurred at Game Over, not on an ordinary
death. Scene `$AC` was missing from the read-only presentation adapter and was
therefore rejected as unknown by the HD renderer.

ROM `$69B8` handles Game Over. It retains the existing stage, renders the
message through the dialogue system, and returns to the title after its timer
or button input. `$6A0E` tests `$FFC1C8` to select the retained theatre layout.
The adapter now maps `$AC` to the gameplay or Janken presentation accordingly.
It does not change guest state, the message, controls or timing.

`tests/scenarios/game-over.json` reaches Game Over through ordinary inputs.
The regression first failed because the HD capture was missing. After the
fix, frame 3200 shows HD scenery with the live Game Over panel; frame 3400 is
the title. Paired HD/original runs have identical guest RAM at both points and
identical native framebuffers. The panel pixels are checked against the native
rendering; the surrounding frame must contain substantial replacement art.

The scene unit test also covers the theatre flag and its extended object list.
An actual Janken Game Over outcome is not covered by this route.
