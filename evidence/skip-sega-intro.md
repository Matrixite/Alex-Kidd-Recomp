# Direct title startup

The adapter returns immediately from the isolated Sega-logo routine at ROM
`$2DD4`, called by `$37AA`. The generated-code hook and interpreter both treat
this handled entry as a return. Reset, hardware/audio initialization, the
caller's `$1922`/`$37B8` setup and the complete title initializer still run.
The ROM and input state are unchanged. This applies to HD and original graphics.

`tests/startup.test.mjs` checks compiled and interpreted execution with strict
JSR stack checks in both graphics modes. The title state is active by frame 30,
visible title artwork is captured at frame 120, and ordinary controller inputs
enter gameplay or Options. The earlier executable failed the new frame-30 assertion.
There can still be a brief black loading interval during normal title setup.

Skipping the logo intentionally changes startup timing relative to the
unmodified ROM; absolute-frame reference captures spanning boot need to account
for that difference. Existing fixed-frame reference tests and capture tools
explicitly set `AK_TEST_ROM_INTRO=1` alongside `LNG_SCRIPT=1` to replay the original
intro. Both flags are required; ordinary launches always skip it. The new startup
test explicitly disables this reference-only override and verifies eight cases
(two destinations, two graphics modes and two execution modes).

Validation on 2026-10-29: all 11 native tests passed. The startup test and four
existing Options/Game Over integration tests passed. The portable package passed
all 354 file hashes and launched from a different working directory.
All eight direct-startup cases also passed against the packaged executable.
