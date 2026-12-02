# Development-build review

A fresh read-only reviewer inspected the branch against the approved design.
The first attempt was interrupted by a service usage limit; the resumed review
completed on 20 October 2026.

Confirmed findings and changes:

- Sprite SAT ownership must precede plane-priority composition. Separate
  transparent low/high layers now erase the opposing layer where an earlier
  sprite owns a pixel. A synthetic SDL test covers sprite/sprite and
  sprite/background overlap.
- Mixed two-channel effect recordings could lose an unaffected track when one
  channel was interrupted. Derived track recordings now retain independent
  playback; A6→A0 has a bridge-level regression.
- Portable packaging no longer pins a specific local redistributable version.
  Visual Studio 2022 discovery supplies the installed x64 release runtime.
- Packaging rejects non-Release CMake configurations and requires a successful
  Release build receipt matching the executable and asset-index hashes.
- Stage verification now fails on mismatched reference fields, an incorrect
  stage selector or a missing HD capture.

Full progression is not established by these fixes. Scanline sprite limits,
palette transitions, complete shops/Janken/bosses and the ending remain outside
the current verified coverage.
