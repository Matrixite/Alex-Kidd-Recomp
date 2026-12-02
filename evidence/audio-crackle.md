# Continuous audio crackling: PAL audio duration

The user reported crackling throughout music and gameplay. Local runtime
measurements identified a clock mismatch between the PAL game and the audio
drain in the pinned runner, rather than clipping in the supplied recordings.

## Root cause and correction

`runner/sim_step.c` passed a hard-coded 895780 master cycles to
`audio_mixer_drain` every frame. The PAL raster has 313 lines at 3420 master
cycles each: 1070460 cycles. Both the original chip mixer and the replacement
soundtrack receive the resulting PSG-sized output block.

Before the fix, a 900-frame normal-speed run took 18.133 seconds at 49.633 fps
but generated only 3358800 stereo frames at 221680 Hz (about 15.15 seconds of
audio). That persistent shortage forced the delivery bridge to repeat recent
audio. Its ordinary underrun counter does not report these concealed samples.

The reproducible patch now derives the audio drain span from
`GENESIS_MASTER_PER_FRAME`, the same region setting as the raster and pacer.
The WAV-duration regression failed before the fix with 7284864 samples instead
of approximately 8706408 for 1952 PAL frames. After correction it passes for
Natural, Retro and original chip audio. The bounded gameplay RAM dump was
identical before and after the clock correction.

A second normal-speed measurement found up to roughly 130 ms of cumulative
loading delay when the first HD stage and music load. Steady playback headroom
is now 180 ms, allowing one device callback plus scheduling margin; startup
pre-roll remains 200 ms and the ring capacity is 300 ms. This adds buffering
latency compared with the previous 50 ms steady target.

## Verification

- `tests/audio-integration.test.mjs` checks actual WAV duration, audible output,
  music/effect commands and equal guest RAM across all three soundtracks.
  `AK_VERIFY_PACKAGE=1` repeats the test with portable assets and executable.
- `node tools/verify-audio-playback.mjs` runs 2400 frames at normal speed through
  title, stage load, jumping and punching. It checks actual SDL callback counts,
  no concealed/repeated samples, no overflow drops, and normal PAL pacing.
  `AK_VERIFY_PACKAGE=1` selects the packaged executable.
- `AK_AUDIO_DELIVERY_DUMP` optionally writes delivery-ring evidence on close.
  The device is paused first; bridge statistics are copied under its lock.
  This records concealed samples explicitly instead of relying on the upstream
  underrun counter alone.
- Source PCM inspection on the 1952-frame route found no clipped samples for
  original, Natural or Retro output. It does not constitute external speaker
  capture or exhaustive listening coverage.

Large logs and captures are under ignored `evidence/captures/audio-crackle`.
The portable executable hash and final device counters are recorded in
`audio-crackle-package.json`. Measurements cover this machine and bounded
routes; they do not guarantee uninterrupted playback during arbitrary system
stalls or verify every soundtrack loop seam.

Final package check (2026-10-26): 2400 frames in 48.412 seconds at 49.574 fps;
10704000 source frames delivered, 2325504 device frames pulled, zero concealed
frames/events and zero overflow drops. All three packaged soundtracks passed
the WAV-duration and guest-state checks. The full 19-test Node suite passed;
all 10 native CTests passed again after the final buffer setting. The package
passed 350 file hashes and launch from another directory. Focused code review
reported no findings.
