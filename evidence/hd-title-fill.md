# Full-window HD title

The title artwork now draws directly across the complete renderer output after
the internal capture pass. This removes the old 88-pixel top/bottom bands and
the gameplay aspect-ratio borders. The complete image scales to the window
dimensions without cropping the logo or credits. Its aspect ratio follows the
window; Start/Options lettering, cursor and help use a separate uniform scale.

The menu stays centered over the artwork's PRESS START panel, with enough width
and height to cover that baked-in text at different aspect ratios. Help appears
just below the selector on a readable teal strip, leaving the credits visible.
This applies only to the HD title and is independent of the gameplay Widescreen
setting. Original graphics, Options, gameplay and native input logic are unchanged.

Verification: the new integration test first failed on a black corner in the
previous 640×448 title. It checks all four corners and edge centers before/after
Start/Options selection at 640×448, 960×540, 1008×432 and 600×800, with the gameplay
Widescreen setting both enabled and disabled. Tests restore the prior settings.

Source integration: 4/4 passed (title fill, startup in both graphics modes and
execution paths, and both Options tests). Packaged title-fill test passed all
four window shapes. Visually inspected 16:9, ultrawide and tall-window selections.
Release verification passed 356 hashes and a 600-frame launch from another
working directory.
