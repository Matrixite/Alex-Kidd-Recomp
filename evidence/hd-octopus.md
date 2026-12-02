# HD octopus body

The Round 3 octopus's tentacle actors already used the HD atlas, but its central
body actor (`$88`) points to a mutable sprite record at RAM `$C31C`, not a fixed
ROM frame. The renderer's ROM-address lookup therefore missed the body.

The live record is derived from ROM `$38BA6` or `$38BC2`. Only the head turns;
the lower-body pieces keep their orientation. The third piece selects mouth
tiles `$132`, `$14A` or `$150`. Asset compilation now registers these six complete
sprite identities using the existing `stage3_38ba6` HD painting.

The renderer recognizes only the octopus actor and that RAM pointer, then
matches all five submitted sprites, attributes and priority before replacement.
It accepts either current or previous actor position as before, and matches
the actual submitted pose rather than next-frame RAM. Head-only mirroring keeps
the lower tentacles stable. Outside the native sprite cutoff, the complete
27-byte RAM record must match a known pose before the wider view can draw it.

No supplied artwork or ROM was changed. The existing single HD mouth painting
is reused for the three native mouth banks; this change does not add distinct
painted mouth animation frames. Native mouth state and attack timing are unchanged.

## Verification

`tests/octopus.test.mjs` loads Round 3 with the stage selector, then reaches and
dives beside the octopus with directional input. Before the fix, the body
matched only 2,306 of 25,842 sampled HD atlas pixels. The corrected renderer
passes the atlas comparison in both normal and widescreen views while retaining
identical guest RAM and native video to original graphics. Captures at frame
2900 were visually inspected. This is a bounded encounter fixture, not a full
playthrough.

The native `octopus_frame` test checks both head directions and all three mouth
banks, rejecting altered bytes throughout the record. All 13 native checks pass.
Runtime tests preserve settings in `finally` and keep an ignored disk recovery
copy while running.

Final portable verification passed the octopus encounter plus the widescreen
edge-fade and interactive-object regressions (3/3 tests). Release verification
checked all 356 hashes and launched successfully from another working directory.
Fullscreen, smoothing and adaptive widescreen settings were restored afterward.
The source and packaged executable SHA-256 hashes both equal
`1806CB6E3660E7267D6BFA5792E0FE13A2C5B7FE606A5D39B7107BC36EF0303B`.
