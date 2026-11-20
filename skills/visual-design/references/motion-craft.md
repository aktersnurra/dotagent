# Motion craft: deciding, tuning, reviewing

Distilled from Emil Kowalski's design-engineering skills (github.com/emilkowalski/skills,
MIT; Sonner and Vaul author). Tag **[emil]**: one practitioner's firm opinions, specific
and checkable. Use as defaults, break with a reason. `feedback-kit.md` has the copy-paste
CSS; this file decides _whether_, _how fast_, and _what is wrong_.

## 1. Gate: should it animate at all?

Ask how often the user sees it, then name its purpose. If it fails, write no motion.

| Frequency | Decision |
| --- | --- |
| 100+/day (keyboard shortcuts, command palette toggle) | No animation. Ever. |
| Tens/day (hover, list navigation) | Near-imperceptible or nothing |
| Occasional (modals, drawers, toasts) | Standard animation |
| Rare / first-time (onboarding, celebration) | Delight lives here |

Never animate keyboard-initiated actions. Valid purposes: feedback, spatial consistency,
state indication, preventing a jarring change, explanation. "It looks cool" on something
seen often is not a purpose. Data the user is reading or acting on does not move for style.

## 2. Easing and duration

Pick by situation: entering/exiting → ease-out; moving or morphing on screen →
ease-in-out; hover/color → `ease`; constant motion (spinner, progress, hold fill) →
`linear`; default → ease-out. **Never ease-in on UI**: it delays the first moments, when
the user is watching hardest. Built-in CSS easings are weak; use strong curves
(find more at easing.dev, do not hand-roll):

```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);      /* UI default */
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);  /* on-screen movement */
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);   /* iOS-sheet feel, ~500ms */
```

| Element | Duration |
| --- | --- |
| Press feedback | 100–160 ms |
| Tooltip, small popover | 125–200 ms |
| Dropdown, select | 150–250 ms |
| Modal, drawer, sheet, toast | 200–500 ms (the only exceptions to "UI under 300 ms") |

A 180 ms dropdown feels more responsive than a 400 ms one. Make exits shorter than
entrances. **Asymmetric timing**: slow where the user is deciding (hold-to-confirm fill:
2 s linear), snappy where the system responds (release: 200 ms ease-out).

Springs (drag with momentum, interruptible gestures, "alive" elements, decorative
mouse-follow only): `{ duration: 0.5, bounce: 0.2 }`. Bounce 0.1–0.3, none in most UI.

## 3. Physicality rules

- Never `scale(0)`. Enter from `scale(0.95)` + `opacity: 0`.
- Press: `scale(0.97)` on `:active` (range 0.95–0.98). `scale()` scales children too.
- Popovers, menus, tooltips scale from their **trigger** (`transform-origin` at the
  trigger). **Modals stay centered.**
- Tooltips: delay on first hover, then neighbors open instantly with no animation.
- `translateY(100%)` moves by the element's own height; prefer it to hard-coded px.
- Exit the way it entered (slides up in, swipes down out: same axis).
- Blur masks a crossfade that will not settle: `filter: blur(2px)` + opacity during the
  swap. Keep animated blur under 20 px (Safari).
- Hover motion only inside `@media (hover: hover) and (pointer: fine)`; touch fakes hover.

## 4. Interruptibility

Transitions retarget mid-flight; keyframes restart from zero. Use **transitions** for
anything a user can trigger twice in a second (toasts, toggles, anything a gesture
touches). Use `@starting-style` for entry on mount. Springs keep velocity when
interrupted.

## 5. Performance

- Animate `transform` and `opacity`. `clip-path`, `filter`, and measured-height accordions
  are the tolerated extras. `width/height/margin/padding/top/left` hit layout every frame.
  Swap down: grow/shrink → `scale`, move → `translate`, show/hide → `opacity` then
  `visibility: hidden`.
- Animated `box-shadow` repaints each frame; try `filter: drop-shadow` and measure.
- Never `transition: all`; list exact properties.
- Do not drive a child's transform through a CSS variable set on the parent: variables
  inherit, so every descendant restyles each frame. Write `transform` on the element.
- No `setState` per frame/pointermove; write `element.style.transform` or use a motion value.
- CSS/WAAPI animations of `transform`/`opacity` run off the main thread and stay smooth
  while the page loads; rAF-driven JS animation drops frames then. Rule of thumb: CSS for
  predetermined motion, JS for dynamic and interruptible motion. WAAPI (`element.animate`)
  gives JS control with CSS performance.
- `will-change: transform` only after you see a 1 px shift or measured jank, never on `*`.
- Budget: 16.7 ms/frame at 60 Hz, 8 ms at 120 Hz. A fast laptop hides most problems;
  test a mid-range phone.
- In Motion (framer), `layout`/`layoutId`, drag, and `useTransform` run on the main thread;
  `x/y/scale` shorthands are accelerated only on recent versions. Check the installed one.

## 6. Group choreography

- **One entrance per container.** If the panel slides in, its content is already there.
- No stagger on high-frequency or keyboard-opened UI (menus, palettes, tab content).
- Cast roles: **Lead** moves first and most; **Support** follows smaller; **Decoration**
  fades only; **Static** does not move. Most groups shrink at this step.
- Stagger 30–80 ms between items, total under ~300 ms in product UI; heroes and first-run
  moments may use 100–150 ms steps. Vary distance and delay (shrinking gaps) so it reads as
  a wave, not a metronome. Cap the staggered items; item 20 never waits 20x.
- Never block interaction while a stagger plays.
- Together by default; sequence only when order carries meaning or overlap looks broken;
  start the second move just before the first ends.
- A removed item stops occupying space at once so siblings close the gap while it fades.
- Exits are simultaneous, shorter, simpler. Do not reverse-stagger out.
- Forward navigation moves content left, back moves it right.
- Sub-animations of one component share a timing family (one duration/curve family).
- Re-trigger mid-sequence must stop in-flight animations, not stack them.
- Collapse for reduced motion: drop delays and movement, keep opacity.

## 7. Techniques worth knowing

- **clip-path inset**: `inset(0 100% 0 0)` → `inset(0)` for reveals, hold-to-confirm fill,
  comparison sliders. **Tab color transition**: duplicate the tab list styled as active and
  clip it to the active tab; animate the clip. Colors stay in perfect sync.
- Stable layout as values change: `font-variant-numeric: tabular-nums`.

## 8. Review format and checklist

When reviewing motion, output one table, one row per issue:

| Before | After | Why |
| --- | --- | --- |
| `transition: all 300ms` | `transition: transform 200ms var(--ease-out)` | Name properties |

Check: `transition: all`; `scale(0)` entry; ease-in on UI; centered origin on a
trigger-anchored popover; motion on keyboard actions; UI over 300 ms (non-modal);
ungated hover motion; keyframes on rapid triggers; layout properties animated; same
enter/exit speed; everything entering at once; no reduced-motion variant.

## 9. Tuning and debugging

Judge feel by playing at 2–5x duration, stepping frame by frame (DevTools Animations
panel), testing gestures on a real device, and looking again the next day. Match motion to
personality: playful can bounce, a dashboard should be crisp. When feel cannot be settled
from code, say so rather than guessing a value.

## 10. Removing motion (also a valid fix)

If an app "feels slow" or over-animated, subtract before retuning: first the keyboard-
triggered and high-frequency surfaces, then functional data, then purposeless decoration.
Keep feedback and spatial-continuity motion.
