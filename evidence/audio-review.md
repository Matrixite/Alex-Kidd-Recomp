# Audio observations

The 68000 writes music to Z80 $1D04 at ROM $1C90, ordinary effects to $1D05
at $1CD8, and special effects to $1D06 at $1CB6. The Z80 priority arbiter at
$0214–$0255 selects $1D03. The bridge observes its read at $1028, after priority
selection. It does not play rejected queue requests or change guest memory.

ROM $1BBC resets the ordinary driver and clears work RAM $FE18. ROM $1C4A
sets that word to one and uploads the Janken DAC driver. Reset assertion
observes this distinction. The mixer continues the guest sound driver but
replaces its final PCM stream for natural/retro mode, preventing duplicate
music. Original mode preserves chip PCM. Output and WAV capture use the PAL
PSG clock, 221680 Hz, before the existing output resampler.

All 18 full arrangements and 10 dedicated loops in each soundtrack load as
48 kHz stereo 24-bit PCM. Intros run through the first complete loop period;
subsequent playback uses the dedicated loop file. One-shot jingles retain
their recorded ending. Effects/voice load as 44.1 kHz stereo 16-bit PCM.

Z80 $1089–$10F7 maps ordinary single-channel effects to slots $1E97/$1EC7/$1EF7.
Two-channel A6/AF/B7 use $1EC7 and $1EF7. The review found that removing a
mixed WAV on any overlap killed both channels. These three effects now use
six derived single-track recordings, with independent channel ownership.
`tools/prepare-effect-stems.py` reproduces them using the existing reference
harness in project-local build files, selecting each original track header in
Z80 RAM. The supplied ROM and recordings remain unchanged. The isolated
initialization changes oscillator phase: these stems do not sum bit-exactly
to the mixed export. Their manifest records this limitation and content hashes.

The command integration test runs title, round card, Town, jump (A0) and
punch (A1) in original/natural/retro modes. Both replacements produce different
audible PCM and byte-identical guest RAM. Unit coverage includes WAV parsing,
interpolation, looping, pause, stop, reset, voice selection and A6→A0 partial
channel interruption.

Remaining: audition of sustained five-second AD/B0/B1/C0 export seams, full
Janken/vehicle/boss/ending sequences, and special-effect channel preemption.
Numeric waveform tests do not establish subjective audio quality.
