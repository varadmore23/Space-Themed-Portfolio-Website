# The Listening Post

A personal portfolio set in a private listening cabin in orbit. HTML pages come first and work alone; a Three.js cabin loads behind them.

## Run it

Needs Node 20 or newer.

```
npm install
npm run dev        # http://127.0.0.1:5190
```

Production build, checked and served locally:

```
npm run build      # type check, build, then a list of samples and broken references
npm run preview    # http://127.0.0.1:4190
```

Tests: `npx playwright install chromium` once, then `npm run build` and `npm test`. See `docs/QA.md` for what they cover and what was measured.

Add `?still` to any address to see the version without WebGL, or use the switch in the Menu. `/?inside` skips the opening and starts in the cabin.

## Make it yours

Everything you edit is in `content/`. Step-by-step instructions are in `docs/CONTENT.md`.

| File | What it holds |
| --- | --- |
| `content/identity.ts` | Name, role, one line, biography, email |
| `content/links.ts` | Social links |
| `content/projects.ts` | Case studies |
| `content/log.ts` | Education, roles, awards, certifications |
| `content/skills.ts` | Skills, and the projects that show them |
| `content/albums.ts`, `content/manga.ts` | Favourites and your notes |
| `content/playlist.json` | The playlist: display only, never fetched or played |
| `content/site.ts` | Résumé PDF and optional contact endpoint |

Items with `sample: true` show a small Sample tag. Delete that line when the item is yours. To build without any samples, set `VITE_HIDE_SAMPLES=1`; sections with nothing in them then disappear.

## How it is made

| Path | Job |
| --- | --- |
| `src/shared` | Contracts, state, router, layout and camera positions |
| `src/ui`, `src/content` | Pages and content loading |
| `src/exterior` | Black hole: light paths integrated once through Schwarzschild spacetime, then gas animated over them |
| `src/opening` | The ship from outside, the flight aboard and the warp |
| `src/scene` | Loads the cabin and its baked light |
| `src/camera`, `src/interaction`, `src/objects` | Camera moves, picking, lamp, star finder, log, badge, drawer, chart, console, tray, sounds |
| `src/collections` | Records, manga, Webb telescope, playlist |
| `pipeline` | Blender and Cycles scripts that build the cabin. Optional: only needed to change the room. See `docs/PIPELINE.md` |

To host it, any static host works if unknown paths fall back to `index.html`. Nothing here deploys by itself.

## Credits

- Cabin, objects, textures, project images and sleeve backs: made for this project by the scripts in `pipeline/`, `src/collections/` and `src/ui`. No third-party models. Album and manga covers are the publishers' own; the playlist cover is the one on Apple Music.
- Typefaces, all under the SIL Open Font License and through Fontsource: Doto (names and titles), Newsreader (everything you read), Archivo (printed things in the cabin).
- Libraries: three.js, Preact and Preact Signals (MIT).
- Black hole physics checked against NASA's description of its accretion disc visualisation; telescope proportions against NASA's Webb overview. No NASA images are used.
- Idea of exploring someone's personal space, with a quick path for busy visitors: inspired by the public description of [Kayzee XP](https://github.com/lefotugrapher/kayzee-xp). No code, assets, copy or layout were taken from it.
- Album and manga titles belong to their owners and are listed as favourites. Their covers in `public/content/covers/` are the real artwork, fetched from Apple Music, Apple Books, the Cover Art Archive, Amazon's product pictures and the publishers, and belong to their publishers. For manga, all fronts are real, and so are the backs except those of Orb, Smoking Behind the Supermarket and Oshi no Ko, which were laid out here from the front. The spine of Delicious in Dungeon is real; the other nine were made here from each cover's own lettering and colours. Project pictures: see `docs/CONTENT.md`.
