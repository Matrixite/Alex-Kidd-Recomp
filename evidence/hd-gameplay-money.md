# HD gameplay currency

The stage HUD uses the same live 16x16 font uploads as Janken. ROM `$9E60`
places its currency sprite at (192,8), with two packed digit sprites at
(208,8) and (240,8). The existing font matcher now handles these stage HUD
positions and draws the same gold font already used by Janken and the menus.

Each visible glyph is matched against its actual uploaded tile pixels. The
renderer does not format a second copy of the balance or cache old digits.
Blank cells and unknown patterns retain native rendering; sprite ordering,
palette brightness and original graphics mode remain intact. The shared
stage rendering also covers the retained HUD during Game Over.

`tests/gameplay-money.test.mjs` deliberately sets native BCD balance fixtures
and the game's upload-dirty flag. It checks 0, 10, 1230, 4560, 7890 and then
0 again, covering every digit, the currency symbol and clearing leading
positions. Original/HD guest RAM and native framebuffer remain equal.
F10 switches to original graphics and controller L3 switches back; screenshots
must match the respective baseline at every captured value. These are balance
fixtures, not a claim of collecting or spending each tested amount naturally.

The appearance assertion failed on the previous build (zero gold HUD pixels).
The updated source and portable builds are checked with the same test using
`AK_VERIFY_PACKAGE=1`; all six values and both toggles are checked in each build.
The internal 1280x896 HD frame at 7890 must exactly match the source, before
user-configured window scaling (2x source defaults versus 4x release defaults).
The existing Janken route and Game Over route are also checked for regressions.
