# Third-party notices

Dependency identities are recorded in `dependencies.lock.json` in the source
project. The portable folder includes their license text under `licenses/`.

| Component | Use | License text |
| --- | --- | --- |
| mstan/segagenesisrecomp | Recompiler integration and Genesis runtime | genesis.txt (PolyForm Noncommercial 1.0.0) |
| mstan/m68k-recomp-core | 68000 code generation | m68k-recomp-core.txt |
| mstan/z80-recomp-core | Framework build dependency | z80-recomp-core.txt |
| RetroPortingToolKit/rbengine | Runtime support | rbengine.txt |
| RetroPortingToolKit/recomp-net | Runtime support | recomp-net.txt |
| SDL 2.28.5 | Window, input and audio device | SDL2.txt |
| ymfm | YM2612 synthesis | ymfm.txt |
| superzazu Z80 | Sound CPU execution | superzazu-z80.txt |
| minicoro | Coroutine support | minicoro.txt |
| Clownacy clowncommon | Shared integer utilities | clowncommon.txt |
| MuseScore General 0.2 | Samples in the supplied natural arrangements | MuseScore-General.md and sample-source CSV |

Microsoft Visual C++ 2022 runtime DLLs are copied from the installed Visual
Studio redistributable directory for app-local Windows use. Windows system
libraries, WIC and the Universal CRT are provided by Windows.

The supplied Alex Kidd ROM, game artwork and compositions retain their
respective ownership. This local package includes the user's supplied ROM and
assets for their requested build. It has not been published or uploaded.

The supplemental Janken theatre background was generated for this build.
Its source references and prompt brief are recorded in
`licenses/Janken-background.md` in the portable package.

HD interactive objects reuse the supplied town painting with supplemental
generated platform/cloud art. Sources and prompts are recorded in
`licenses/HD-objects.md`.

Genesis Plus GX is used only by offline verification tools and is not linked
into or shipped with the game. Python, Capstone and z80dis are analysis tools;
they are not runtime dependencies or included in the portable package.

The static HD glyph atlas is rendered from the installed Windows Comic Sans MS
Bold font. No font software is distributed. See `licenses/HD-story.md`.
