The two 64KB snapshots are independently captured work RAM from the supplied
European Rev A ROM, using the existing Genesis Plus GX libretro DLL. They retain
the DLL's little-endian word storage; scene_state_test swaps each word before
reading guest addresses. No ROM code is contained in these files.

Reproduce with tools/capture-scenario.mjs tests/scenarios/action.json. The
reference timeline presses Start at frames 1200 and 1500, Right at 1820 and
Jump (Genesis C) at 1840. Frame 600 is title; frame 2000 is Round 1.

ROM SHA256: 2350db9a337486a673dcc82e6ca9885dc47793759b5ca884607448bd0259a948.
