# Softer widescreen object arrivals

Root cause: ROM `$393A..$3948` excludes actor anchors outside x=-32..352 from the
sprite table, although the movement/lifetime bounds at `$3862..$3888` are much
wider. The former HD matcher required a sprite-table match and therefore made
already-active actors disappear abruptly inside the expanded field of view.

The HD renderer now draws known frames for those live offscreen actors, clipped
strictly to the extra margins. It retains the native sprite-table matcher and
fully opaque rendering inside the original play area. Previous-frame actor data
aligns the extra sprites with the existing VDP timing. Virtual entries are
inserted between matched actor slots to preserve sprite overlap order as they
cross the original cutoff.

Newly arriving HD actors at the sides use an eight-frame smoothstep alpha ramp
(about 160 ms at PAL speed), applied only in the extra margins. Lifetime tracking
reads active RAM slots independently of the visibility flag, so blinking does not
restart the fade. No collision, object activation, timing or guest sprite-table
data is changed. Unmapped artwork and objects not yet activated by the game are
not invented; this reduces visible pop-in rather than changing the simulation.

The regression fixture places a known food actor at x=360. Before the change it
was absent from the wide margin. The test now verifies its gradual appearance,
visibility-flag blink, unchanged original play-area pixels, unchanged guest RAM
and unchanged native framebuffer. It restores the user's previous settings file.

Initial validation also passes all 12 native tests and all 11 paired round-load
comparisons, with identical core artwork and RAM. These are bounded fixtures,
not complete playthroughs. Independent review caught the virtual sprite-order
issue and highlighted visibility tracking; both were addressed.

Final packaged edge-arrival/blink and adaptive-view tests both pass. The latter
also checks original graphics remains unchanged and the core HD image retains
its proportions. Release verification passed all 356 file hashes and a 600-frame
launch from another working directory. The packaged executable matches the
tested build. Final review confirmed the ordering and lifetime fixes.
