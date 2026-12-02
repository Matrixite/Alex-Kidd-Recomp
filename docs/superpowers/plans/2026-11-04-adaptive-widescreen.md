# Adaptive widescreen implementation plan

Goal: Add a saved Widescreen On/Off choice in Graphics and adapt HD stage width
to the output aspect ratio, keeping uniform scaling and the original simulation.

Design choice: extend the HD level view using the supplied complete maps. Stretch
would distort the artwork; cropping would remove vertical gameplay information.
Original graphics and fixed-layout screens retain their existing aspect ratio.
The ROM's object activation boundaries remain unchanged. The default is On;
Apply saves the setting and Back discards drafts like the other Graphics choices.
These are implementation choices, not a claim of additional user approval.

- [x] Add an integration test comparing wide/off views and guest RAM at two wider
   aspect ratios; observe failure on the existing binary.
- [x] Add configuration persistence and the Widescreen menu row. Update navigation
   tests to cover Apply, Back and restart with the new row.
- [x] Expand the HD stage target and sprite layers, preserving the central native
   view and using full map data outside the ROM's live viewport. Clamp the view
   at map boundaries. Keep live tiles authoritative inside the original view.
- [x] Check proportional scaling, original mode, menu transitions and settings.
   Run existing Options/graphics checks and native tests, inspect captures, then
   package and verify the updated game (final package verification recorded in evidence).

Limits to verify/document: offscreen object activation, cleared tile persistence,
small windows, ultrawide targets, stage edge clamping, fullscreen/resizing.
