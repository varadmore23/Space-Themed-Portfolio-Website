# Direction: Off-Axis Watch

One seated viewpoint. The round window sits right of centre, so a dark carbon wall at the left carries the live name and role. The star finder glows below the text in the strongest interior light. Desk wings curve back on both sides.

## Adopted ideas
1. **Tool lights the ring** (interaction inventor). Skills are tools in foam cut-outs in the equipment drawer. Choosing one lifts it and lights amber ticks on the star finder beside the projects that used it. `store.skillId` drives both.
2. **The lamp follows your attention** (interaction inventor and production designer independently). One real-time shadow-casting spotlight swings between stops. Its direct light is NEVER baked, so moved books and sleeves cast honest shadows.
3. **The pencilled flight chart is the object guide** (interaction inventor). `/guide`: a hand-drawn plan of the cabin with ticks on objects already opened. Session only, no score.

Also: opening Projects moves the camera through the point where finder ring, window and black hole are concentric (production designer, pitch B). Routes render text at once and the camera catches up; any key or click skips a move (visitor advocate). Three-lens turret was rejected: it needs process art the owner has not supplied.

## Look
- Palette: `--void #000`, `--carbon #1b1a17`, `--ivory #efe7d6`, `--paper #e2d9c6`, `--ink #1d1a15`, `--amber #e39a3b` (indicators only), `--cold #a9bdcb` (focus ring, reflected light).
- Type: Doto, a dot matrix with round dots, for names and titles from 24 px up. Newsreader, a fine-stroked book serif, for everything that is read: it is the opposite of the dots, so the two never compete. Archivo stays on printed things in the cabin only. Sentence case everywhere.
- Reading surface: one for every section, a piece of a huge black circle that grows out of the black hole and falls back into it (`src/ui/Horizon.tsx`). Same width, ground, title place and first row everywhere.
- Getting around: first the objects, with their names floating over them; then a thin line of words under the desk. On a phone nothing lies below the live cabin; the bar appears on open pages. The way out is one button, Back to cabin, always top left.
- Links: a small ring that fills with amber. Only links inside a sentence are underlined, with a row of dots. Red means "you are here" and nothing else.
- No glow borders, gradient washes, eyebrow labels above headings, middle-dot metadata strings, arrows glued to buttons (except "View on Apple Music ↗" and external links), numbered markers except the ordered track list.
- Copy: plain verbs, no space jargon in controls. First person only in the owner's own notes.

## Content
The content is the owner's own, taken from their résumés, certificates, repositories and messages. Nothing is filled in on their behalf: albums and manga have no favourite track or arc until they name one. Notes on manga describe the book, not an opinion. Albums and manga show their real covers, as the owner asked on 27 December 2026; the playlist cover is the one on Apple Music. An album's coloured vinyl is a real edition with its source in `content/albums.ts`; without one it is black. `<SampleTag/>` still marks any item with `sample: true`.

## Second critique, on real screenshots
| Reviewer | Removed | Fixed |
| --- | --- | --- |
| Production designer | Resting hotspot rings on the opening view, which read as dust | Webb sunshield rebuilt as five taut, separate sheets |
| Visitor advocate | Pinned star finder strip on phone case studies | Problem now comes before the picture |
| Interaction inventor | Second "Turn record" button | A chosen skill links straight to the lit star finder |

Smaller points also done: smooth photon ring, telescope moved clear of the leaning sleeve, truer printed colours, a Previous / Next object stepper for phone Explore, plain descriptions beside project names, amber kept for skill marks only, drawer closes when leaving About.

## Second round, asked for by the owner
- The site opens outside. The black hole is the subject: large, off centre, nothing in front of its shadow. The owner's ship, carrying their name, crosses below it. "Come aboard" flies into the lit docking port through a warp and lands in the seat, facing the same way. Links still go straight to their pages, any key ends the flight, and reduced motion cuts.
- The telescope deploys in the real order: pallets, tower, booms, layer tension, secondary mirror, mirror wings. It turns slowly and can be turned by hand. Two liberties: the secondary mirror telescopes out instead of swinging on hinged struts, and the optics lean back.
- A hovered volume slides half out of the shelf; a chosen one comes all the way and is held closer.
- The drawer holds spacewalk and flight equipment instead of bench tools.
- The radio has a 96 x 18 LED matrix that keeps the contact details moving. The Contact page lists the same facts as text.
