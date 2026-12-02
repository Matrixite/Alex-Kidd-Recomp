# Alex Kidd Windows recompilation — development build

The Windows build runs the supplied European Rev A ROM with the workspace's
HD title, 11 round maps, 353 mapped sprite frames and replacement soundtrack.
Janken uses a supplemental HD theatre and the supplied HD character artwork.
The opening story uses smooth gold lettering with its original scrolling and Start skip.
The HD title shows the live Start/Options selection, and Options uses matching
gold text and teal panels for every submenu.
The complete HD title artwork fills the window, including widescreen and
fullscreen displays. Its controls scale uniformly and stay centered.
Original gameplay controls movement, collision, enemies and progression.
This is a working development build. A complete start-to-ending playthrough
has not yet been verified.

## Play

Open **Play - Natural.cmd** in the portable `dist/AlexKiddRecomp` folder.
The other shortcuts select the retro soundtrack, original chip audio, or
original graphics and audio. Keep the whole folder together when moving it.
The shortcuts validate the ROM and required runtime files before launch.
The Sega logo intro is skipped in both graphics modes; startup goes straight
to the title screen after normal initialization.

| Action | Keyboard | Xbox-style controller |
| --- | --- | --- |
| Move | Arrow keys | D-pad |
| Jump (Genesis C) | C | X |
| Punch (Genesis B) | X | A |
| Genesis A | Z | B |
| Start / game pause menu | Enter | Start |
| Switch original / HD graphics (gameplay only) | F10 | Left-stick click (L3) |
| Switch original / remixed music (gameplay only) | M | — |
| Fullscreen | F11 or Alt+Enter | — |
| Runtime menu | Escape | — |

F7 opens the nine-slot save-state browser. In HD it uses the matching gold
lettering, teal panels and a highlighted selection, with saved previews when
available. Use arrows to select and Escape to return. Save/load operations
remain unavailable in this development build; this screen update does not
enable them.

In HD, press Enter (controller Start) once to open Start/Options immediately.
Original graphics retains the original title animation and extra Start press.
Use Up/Down to select, then press Enter again to open your choice. Inside Options,
use arrows to select, Z or C to confirm, X to go back, and Enter to leave.
Sound Test has its own Exit entry. On an Xbox-style controller, use the D-pad,
B or X to confirm, A to go back, and Start to leave. Resize the window freely;
the original 320×224 gameplay view is drawn at four times its resolution.
Set volume and controller bindings in the runtime menu.
Press F10 or click the left stick to switch graphics during stage gameplay or
Janken matches. Switching is disabled on the title, Options, opening story,
attract demo, Game Over and other menus or transitions. The current graphics
choice is retained on those screens. Audio stays on the selected soundtrack.
Each launch starts with the graphics mode chosen by its shortcut.

Press **M** during stage gameplay or Janken to switch between original and
remixed music. The change crossfades without restarting the current song and
also updates the Music choice in Options. F10 and L3 still switch only graphics.
The music shortcut is inactive on the title, story, menus, and Game Over.

In **Options**, move down past **Exit** to **Music**. Left/Right or Z/C switches
between **Original** and **Remixed**; controller D-pad Left/Right or B/X does the
same. The change crossfades immediately and remains selected for this session.
Up returns to Exit, and Enter/Start leaves Options. The setting is available
with either graphics mode. A new launch uses its shortcut's soundtrack; the Retro
shortcut uses the retro remix when Remixed is selected.

In **Options**, move down past **Music** to **Graphics** and press Z/C (controller
B/X). Choose the window resolution, Windowed/Fullscreen display, and Sharp/Smooth
filtering with Left/Right. Select **Apply** to use and save the settings for the
next launch. **Back** or X discards changes that have not been applied.
Fullscreen uses the desktop resolution; windowed presets are limited to sizes
that fit the current monitor. The game keeps its aspect ratio with black borders
where needed. The Graphics menu is available with either graphics style.

**Widescreen** is On by default. With HD graphics, stages adapt to the window or
monitor shape by showing more of the supplied level maps horizontally, keeping
Alex and the artwork in proportion. Choose a wide window resolution or fullscreen
to see the difference. Set Widescreen to Off and select Apply to restore the
original view; this choice is saved for later launches. Original graphics,
story and Options retain their existing proportions and layout. The HD
title fills the window independently of this setting.
Already active objects draw across the wider view, and newly arriving HD objects
fade in briefly in the side margins to soften pop-in. The normal play area remains
fully opaque. The game still controls when enemies and objects become active.
Chests and bouncy blocks use their HD object tiles throughout the expanded view.
The extra view is limited by the available map, and narrow rooms may have empty
space beyond their walls.

Janken dialogue, its money counter and the blinking PUSH prompt use the same
smooth gold HD lettering as the story and menus, following the original
game's text and timing.
The Yes/No selector also uses an HD pointing hand that follows the live selection.
HD Janken theatres follow the Widescreen option: curtains move to the outer
edges and the floor/audience extend across the window. Live characters, dialogue,
choices and the prize stand remain centered at their original scale, including
the retained theatre at Game Over. Widescreen Off restores the original framing.

Round-start cards use matching teal-and-gold styling, HD stage names, rice-ball
progress markers, Alex artwork and the live spare-life count. The original
card timing and gameplay-only graphics switch remain unchanged.
With Widescreen enabled, the card's background and panel expand to the window
width while the text and artwork stay centered and in proportion. Turning
Widescreen off restores the original card proportions.

The gameplay **Pick One** item menu uses HD item artwork, gold lettering and
teal cards. Counts, the pointing hand and equipped-item indicators follow the
live game. Use arrows to select, Z/X/C to equip or select Exit, and Enter to resume.

Advanced launch: `Launch.ps1 -Soundtrack natural|retro|original -Video hd|original`.
`-Rom` accepts an explicit ROM path. `-ValidateOnly` checks files without opening
the game. Direct executable launches accept the ROM path as their first argument.

## Coverage and current limits

- All 11 rounds passed a controlled load test against Genesis Plus GX: the
  checked scene, map address and player coordinates matched exactly. These
  fixtures select a stage during its loading card; they are not a playthrough.
- Title, movement, jumping, punching, death/reload, pause, swimming and the
  Round 10 helicopter have bounded runtime coverage. HD rendering and both
  replacement soundtracks preserve guest RAM in paired input runs.
- Options has bounded input coverage for No Credits, difficulty, control
  settings, Sound Test, Janken selection, Exit and starting gameplay with the
  selected controls. Its scene, submenu, cursor choices and settings matched
  Genesis Plus GX at 31 sampled frames. HD/original/F10/L3 runs preserve guest
  RAM, native video and music commands. Physical controller testing and playing
  all four Janken practice matches remain unverified.
- Game Over keeps the HD stage behind the original message. A regression
  route verifies the message, unchanged game memory and return to the title.
- Supplied scenery, player/enemy/object atlases and terrain animations are
  bound to original ROM identities. Chests, orb platforms, breakable blocks,
  moving platforms and clouds use matching HD artwork. Live pixel checks
  also cover the octopus's RAM-built body in normal and widescreen views.
  Its body uses the supplied HD painting alongside the existing HD tentacles.
  These checks
  preserve cleared tiles and reject altered graphics. HUD and uncovered
  scenes retain original graphics. Round 10 intentionally has
  empty scenery maps. Shops, bosses and ending need further validation.
- Janken has an HD theatre, audience, player/opponent animations, cheering
  figures, hand choices and pendant prize. Dialogue, prompts, currency and
  unmapped prize graphics retain their live original rendering. An ordinary
  input route through the first town match reaches a tie with identical guest
  RAM and native video in HD/original modes. Other opponents and win/loss
  branches still need playthrough validation.
- Natural and retro music use their dedicated loops after the intro. All audio
  advances for the full PAL frame duration; playback
  keeps a 180 ms cushion for HD asset-loading pauses.
  Original effects and Janken WAV are mapped to accepted driver commands. The four
  sustained effect exports are five-second clips; repeated playback of those
  clips still needs seam audition. Janken countdown and voice commands were
  exercised through the first town match's tie result. Three two-channel effects use six derived track
  recordings to preserve independent interruption; the supplied source audio
  is unchanged.
- Original 68000 routines are compiled to native code; dynamically executed
  RAM helpers still use the runtime interpreter. This is not a claim of a
  completely static translation or cycle-exact hardware reproduction.
- Save-state/rewind resume is not yet supported by the Alex Kidd adapter.

## Build and verification

Source is in `windows-recomp`. Requirements: Windows x64, Node.js with system
certificate support, Visual Studio 2022 C++ tools/Windows SDK and CMake/Ninja.
The existing ROM and asset folders must remain beside this source directory.

```powershell
.\tools\bootstrap.ps1
.\tools\build.ps1
ctest --test-dir build/native --output-on-failure
node --test --test-concurrency=1 tests/*.test.mjs
.\tools\package.ps1 -SkipBuild
```

The bootstrap pins dependency commits and validates TLS. The build validates
the source ROM SHA-256, generates asset bindings, reapplies the recorded runtime
fixes, recompiles the ROM and links the game. No source ROM or art is patched.
The package includes app-local runtime DLLs and license notices.

See `evidence/` for address evidence, runtime findings and the coverage report.
Large trace captures and generated sources stay outside Git.
