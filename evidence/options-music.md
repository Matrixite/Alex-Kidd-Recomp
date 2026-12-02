# Options music selection

The main Options screen includes a Music row after Exit. Left/Right or native
A/C toggles Original/Remixed. Up returns to Exit, B preserves the native Back
behavior, and Start preserves the native leave-Options path. Native controller
input processing supplies the same edge bits for keyboard and gamepad bindings.
The setting lasts for the process; launch shortcuts still choose the initial
soundtrack and natural versus retro remix variant.

The `$5E96` entry hook runs before Options processes input. The host row takes
focus after native selection `D030=5`, consumes its own input edges and leaves
the original six menu entries and submenus intact. HD Options draws the row
with its normal gold/teal styling. Original graphics receives a small settings
overlay, hiding the native Exit hand while the added row has focus.

The chip synthesizer and remix mixer both advance continuously, including when
muted and during scripted turbo capture. A 40 ms blend selects their output,
so switching does not restart tracks or replay effects from a stale queue.
Original uses the native chip stream; Remixed uses the existing replacement
music and original-effect exports. No source audio or ROM bytes are changed.

The regression test first failed on the prior executable because no music
switch occurred. It now compares the switched WAV against separately captured
Original and Remixed references after each transition, checks held-button
behavior, compares complete guest RAM, and follows Exit through title into
gameplay. Reference audio must actually differ. Existing Options and audio
integration checks also cover settings, Sound Test and gameplay effects.

Validation on 2026-11-04: all 11 native tests and four Options/audio integration
tests passed. The new switch route also passed in interpreted execution with
original graphics and in the portable package. WAV comparisons verify both
choices and retention through the return to title and entry to gameplay.
Both menu presentations were visually inspected. An additional pixel assertion
checks complete removal of the native Exit hand while Music owns focus.
The final package validates 356 file hashes and launches from another directory.
