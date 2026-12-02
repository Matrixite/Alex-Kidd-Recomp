# HD Janken selection hand

`selection-hand-hd.png` is a supplemental transparent sprite generated on
27 October 2026 using the built-in OpenAI imagegen tool and imagegen skill.
The reference was the live Janken Yes/No screen captured at frame 7250 of
the existing town-Janken route. The supplied remaster atlases are unchanged.

Final generation prompt:

> Create ONE isolated HD 2D game UI cursor sprite on a genuinely transparent
> background. The attached image is STYLE AND POSE REFERENCE ONLY: the tiny
> peach/red pointing hand to the left of 'Yes' in the black choice box. Output
> only the replacement hand, not the scene or text. A compact peach-skinned
> cartoon hand pointing horizontally RIGHT with one extended index finger,
> folded remaining fingers, a clear thumb, a short wrist on the LEFT. Preserve
> the reference's rightward orientation and squat near-square silhouette.
> Match the game's smooth clean outlined cartoon remaster art: dark reddish
> brown bold outline, warm peach skin, coral/red cel-shaded underside, soft
> cream highlight; crisp smooth edges, readable at 64x64 pixels. No glove, no
> sleeve, no jewellery, no whole arm, no glow, no drop shadow, no words, no
> symbols, no border or background. Center one hand within a square canvas
> with modest consistent transparent padding, all anatomy fully visible.
> This will be drawn as a 64x64 selector sprite.

The generated PNG is retained unmodified at 1254×1254 pixels. Rendering uses
source rectangle (206,347,850,568) to omit unused transparent padding and a
64×44 output rectangle, preserving the artwork's aspect ratio and the
original selector's 16-pixel width. The pivot is (32,56) relative to the
actor's position at four-times native scale.

The replacement is bound to ROM frame `$52EE` only after its complete live
sprite record matches. The ROM still controls the selected answer, movement,
visibility and input. Original graphics mode retains the original hand.
