# HD Janken losing animation

The theatre and player atlases did not include the separate reaction actor
(type `$97`). Its frames `$3A1C2` through `$3A2AC` therefore fell back to the
original weight, dust, eyes, and kicking shoes. The HD scene itself remained
active throughout the animation.

Added eleven complete frame bindings and a supplemental transparent atlas.
The existing full SAT match and sprite composition handle replacement; no
simulation, scene classification, or renderer behavior changed. Normal and
adaptive widescreen share the same native actor anchors.

## Regression coverage

`node --test tests/janken-loss.test.mjs` follows the Town theatre input route,
selects scissors at frame 8000, loses to rock, and acknowledges the result.
It captures the falling weight, eye reveal, both kicking directions, and
return to gameplay. Each capture compares full guest RAM and native output
between original, HD, and widescreen HD; audio command traces must also match.
The presentation assertion rejects the original flat black sprite (one dark
color) and requires shaded HD artwork at every sampled reaction pose.

Before the change this test failed at frame 8600: one color instead of more
than 32. This is bounded coverage of one real losing route; other opponents
and all possible animation timings are not claimed as playthrough coverage.
The impact-puff records are bound and assembled, but are not individually
sampled by the replay's five reaction captures.

## Verification

- Release build completed; all 13 CTest checks passed.
- Asset preparation checks passed (3/3).
- Packaged loss replay passed for original, HD, and adaptive widescreen.
- Inspected normal and widescreen captures at the kicking pose and stage exit.
- `tools/verify-release.ps1` verified 358 hashes and launched from another directory.
- Packaged fullscreen, linear filtering, and adaptive widescreen settings remain on.
- Executable SHA-256: `b8068b54ab2340db731b2ddab03aaa18fe60dacf4cd1d561ae2daae2fe7b22a0`.
