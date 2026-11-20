# Gestures and mobile feel

From Emil Kowalski's `gestures`, `apple-design`, and `mobile-native` skills
(github.com/emilkowalski/skills, MIT). Tag **[emil]**. Use for anything dragged, swiped,
or dismissed, and for web apps that should feel installed on a phone.

## Gestures: two phases

- **Track** (finger down): position maps 1:1 to the pointer. No easing, spring, or
  transition; the element _is_ the finger. Write `transform` on the element directly (no
  parent CSS variable, no state per move).
- **Release**: physics finishes the motion. A spring seeded with the **release velocity**
  so there is no seam; a fixed-duration ease makes every fling land identically.
  CSS-only components (sheets) use a transition, never a keyframe.

Rules:

- Dismiss on distance **or** velocity (~40–50% of travel, or a quick flick; roughly
  `abs(distance)/ms > 0.11`). Distance-only thresholds make flicks feel ignored.
- Project where the gesture is heading, then snap to the nearest target:
  `project(v) = (v/1000) * 0.998 / (1 - 0.998)`; target = nearest snap point to
  `position + project(v)`.
- Rubber-band past edges (resistance, not a wall). Snap-back is fast.
- Bounce only after a drag (force was applied), never when closed by a button.
- Interruptible: the user can catch a closing sheet and drag it back. Springs and
  transitions allow it; keyframes do not.
- Linked values (overlay opacity, background scale) derive from drag progress, not from
  separate animations.
- Pointer capture once dragging starts; ignore extra touch points mid-drag.
- Hit targets at least 44x44 px (grow with an invisible `::before`, not layout).
  `touch-action` on the drag axis: `pan-y` for a horizontal carousel, `pan-x` for a
  vertical drag handle, `none` only if the element owns every axis.
- Sheets without JS springs: `--ease-drawer` over ~500 ms on an edge-attached sheet; a
  small floating drawer uses ~200 ms. Keep sub-animations in the same timing family.
- Reduced motion: tracking stays (the user produces it); drop flings, bounce, decoration.

## Mobile web fixes

| Symptom | Fix |
| --- | --- |
| Hover stuck after tap | Gate hover in `@media (hover: hover) and (pointer: fine)` |
| Gray flash on tap | `-webkit-tap-highlight-color: transparent`, then add your own `:active` |
| Wrong height under the URL bar | `100dvh` for app shells, `100svh` for heroes, not `100vh` |
| Page zooms into an input | Input `font-size: 16px` minimum. Never `user-scalable=no` |
| Tap feels laggy | `touch-action: manipulation`; style `:active` / `pointerdown`, not `click` |
| Pull-to-refresh hijacks scroll | `overscroll-behavior: none` on `html, body`, `contain` on inner scrollers |
| Content under the notch | `viewport-fit=cover` + `env(safe-area-inset-*)` |
| Long-press selects button label | `user-select: none` on controls only, never `body` |
| Status bar mismatch | `theme-color` meta per `prefers-color-scheme` |
| Fine in Chrome, wrong on phone | Emulation cannot show these. Test on real hardware |

Branch on capability media queries (`hover`, `pointer`, `env()`), never on user agent or
screen width. Touch and mouse coexist.

## Small type and layout details

- Tracking is size-specific: tight negative on large display text, near 0 on body.
- Leading shrinks as size grows; hierarchy = weight + size + leading together.
- Spacing in `rem`/`em` so a larger system font scales the layout.
- Cap body line length at about `65ch`. Avatar in a flex row: `flex-shrink: 0`.
- Relative timestamps switch to an absolute date after about a week; pluralize with
  `Intl.PluralRules`; format with `Intl.*`, not hand-built strings.
- Gradient fades with a visible edge: use an eased gradient (extra stops along a curve).
