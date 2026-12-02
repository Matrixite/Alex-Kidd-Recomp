# Runtime findings

## Work-RAM mirror omitted by upstream bus

Observed: both generated native code and the framework interpreter produced a flat brown image. Genesis Plus GX running the unchanged supplied ROM reached the animated title.

The native VDP event ring recorded a DMA from `0xFE0000` to VRAM `0xC000`, length 8192 words. Both tilemap regions in captured VRAM contained `0xFFFF`. Upstream bus reads recognized only `0xFF0000..0xFFFFFF`, returning open-bus `0xFFFF` for `0xFE0000`. The 64KB RAM is mirrored through `0xE00000..0xFFFFFF`.

Regression: `bus_mirror_test` wrote `0x1234` to `0xFF0000` and failed reading it through `0xFE0000` against the unmodified source. The correction extends the four read/peek/word-write/byte-write bus checks to `0xE00000`, retaining the existing low-16-bit offsets. No ROM code is patched.

The reproducible patch is in `tools/patch-engine.mjs`; source version is pinned in `dependencies.lock.json`. The boot test now decodes the capture and rejects a flat framebuffer rather than treating a sufficiently large PNG as successful boot.
# PAL timing and stack continuations

The European ROM now uses PAL region/version reporting, 313 scanlines,
53,203,424 Hz master clock, and coordinated PSG/FM/output pacing (49.701459 Hz).
The bus regression first failed on version $A10001 and now checks PAL VDP status
as well as mirrored RAM. The reference DLL reports the same frame rate.

Starting gameplay exposed `PEA $80F4` at ROM $802C followed by RTS at $8076.
The generated RTS ignored the pushed continuation and left A7 four bytes low.
`GENESIS_STRICT_JSR_STACK=1` reproduced the first failure at $3B36, frame 1769;
later corrupted dispatches were consequences, not legitimate code discoveries.
The generator now consumes net pushed continuation slots and tail-dispatches
their actual guest addresses. The native caller's return slot stays untouched.
The gameplay regression failed before this patch and passes after it, including
the original pause transition. Temporary instruction logging was removed.

Reference controller mapping is checked against the primary core implementation:
https://github.com/ekeeke/Genesis-Plus-GX/blob/master/libretro/libretro.c .
`tools/capture-scenario.mjs` applies the same input intervals to both runtimes.
The action capture reaches movement, jump, attack and a death/round reload.
Small boot/frame-phase differences remain; this is not full-game validation.
