# The Listening Post: a personal portfolio in orbit

Working brief for every agent. The site is a finished, working portfolio with a local preview, not a mockup.

## Story
"You have stepped into my private listening cabin during the quiet part of an orbital night shift. I have just left the room. What I build, what I read and what I listen to are all within arm's reach."
Architectural signature: a large circular observation window, a record platter and a brass orbital instrument. Three circles at different scales. The visitor discovers the resemblance through framing and movement; never explain it in copy.

## Opening shot
Seated at a curved workstation inside a rotating habitat with artificial gravity. A huge black hole hangs beyond thick, faintly reflective pressure glass. A slanted stream of white-hot amber plasma folds over its dark centre through gravitational lensing. Exterior nearly black, sparse stars. Brightest arc framed away from text. A warm task lamp catches the edges of worn aluminium, the gold segments of a miniature James Webb Space Telescope and the paper fibres on a shelf of manga. A smoked acrylic dust cover rests open above a turntable. One sleeve leans against the console. A few pencil marks on a paper flight chart suggest someone works here.

The central project instrument (star finder) gets the strongest pool of light inside. Foreground, middle distance and exterior depth. Believable scale, practical fasteners, cable routing, cloth, anodised metal, rubber, smoked glass, a few imperfect surfaces. Quiet enough to see where to click. Palette: warm ivory, carbon, restrained amber indicators, a little cold reflected light.

Avoid: purple nebula wallpaper, generic dashboard cards, glowing borders, excessive bloom, cursor trails, decorative telemetry, XP shell, boot sequence, simulated computer desktop, bedroom composition.

Name and role in crisp restrained live type immediately. Visible controls: **Projects, About, Résumé, Contact, Explore cabin**. Direct portfolio index available at all times. First click can open a project. Entire site silent. No forced intros, logins or tutorials.

## Objects
| Object | Purpose |
| --- | --- |
| Mechanical star finder | **Projects.** Turn its ring or choose a project by name. A small optical viewer frames a real project image. Choosing it expands the image into a readable case study: problem, role, decisions, stack, outcome, gallery, live link, source where supplied. The window's light briefly bends around the image as it opens. |
| Bound flight log | **Education and experience.** Tabs: education, roles, awards, certifications. Dated entries can link to the work they led to. Institution, degree, role, dates legible, no space jargon. |
| Crew badge and equipment drawer | **About, skills, résumé.** Badge flips for a short bio. Skills grouped by the projects that demonstrate them. Direct PDF download only when a file exists. |
| Vinyl crate and turntable | **Favourite albums.** Flip sleeves, inspect back cover, slide a grooved record halfway out into the light, turn it by hand to read the label. Tonearm stays parked. Artist, year, favourite track, personal note. |
| Reading shelf | **Favourite manga.** Individual spines of varied width, worn corners, paper edges, dust jackets, retaining rail. Pull a volume forward: cover, author, favourite arc, short spoiler-free note. List view on small screens. Original typographic jackets as placeholders. |
| Miniature Webb telescope | **Apple Music playlist (display only).** 18 gold hexagonal segments, support struts, five-layer silver sunshield. Selecting it tilts the mirror toward the window; pedestal unfolds into a backlit catalogue: cover, title, track list. |
| Transmission console | **Contact.** Copyable email, real configured social links. Send confirmation only if a working backend confirms delivery. |

**Signature interaction:** a track whose album is in the crate shows "Find on shelf". It takes the visitor to the matching sleeve, which slides forward under the task lamp. "Back to playlist" restores the same list position and keyboard focus. With reduced motion, move directly between views.

## Playlist rules
Free and self-contained. No playback, previews, embeds, streaming, API calls, keys, accounts. No play button, transport controls, progress bar, radio or "now playing" anywhere. `content/playlist.json`: `title`, optional `description`, local `coverPath`, optional `appleMusicUrl`, ordered `tracks[]` of `title`, `artist`, optional `vinylId`. Numbered list, count derived from the list, scrollable, accessible without WebGL. "View on Apple Music ↗" only when a URL exists, new tab, explicit click. Never fetch it. Works with all external requests blocked.

## Realism
Cycles path tracing for indirect light, contact shadows, reflections, hero views. Reproducible build script. Bake static lighting, export optimised geometry. Three.js + TypeScript. Moving parts separate from baked surfaces: a lifted book leaves an empty slot, a sliding sleeve casts a moving shadow, mirror highlights change as the telescope rotates. No shadows painted beneath something that moves. No flat room picture stretched across a camera orbit. Physically informed black hole, lensing localised to the exterior, correctly occluded by glass, rim and room. Never describe bloom or SSR as ray tracing.

## Visitors
- All content in one typed editable `content/` directory. Clearly marked sample data. Never invent credentials, employers, results or endorsements. Omit empty sections and broken actions.
- Semantic HTML, real links for shareable project routes, browser Back, Escape, visible focus, keyboard activation, persistent way back to the whole cabin, optional object guide. No hover-only controls or precision dragging.
- Phones: purposeful close-up views, thumb-friendly controls, direct index. Respect reduced motion. Lightweight static view with the same information when WebGL is unavailable. First screen usable while heavy assets load.

## Reference for spirit only (never copy code, assets, copy, layout)
https://github.com/lefotugrapher/kayzee-xp : intimacy of someone's personal space, camera transitions into objects, fast path for busy visitors.
The owner also attached a visual reference: near-black frame, a huge black hole right of centre with a white-hot amber disc slanting up from lower left to upper right, a thin photon ring, bright arc over the top, crisp white grotesque heading at the left, small monospaced labels, sparse stars.
