# Editing the content

Everything a visitor reads lives in `content/`. Images and the PDF live in `public/content/`. You do not need to touch `src/`.

Run `npm run dev` and keep the page open: it updates when you save. Run `node scripts/check-content.mjs` at any time to see what is still a sample, which files are missing and which references point nowhere. `npm run build` runs the same check and stops only for broken references.

**Samples.** The content is real now. If you ever add a placeholder, give it `sample: true` and it shows a small "Sample" mark until you delete that line. An address written in a file as `/content/...` means the file `public/content/...`.

## Who you are: `content/identity.ts`
| Field | What it does |
| --- | --- |
| `name`, `role`, `line` | The opening screen, browser title and résumé heading. Keep `line` to one sentence. |
| `bio` | List of paragraphs on the About page. The first is set larger. The back of the crew card uses `line`, or the first paragraph when there is none. |
| `location` | Contact page and résumé. Delete the line to leave it out. |
| `email` | Contact page and résumé. It becomes a working mail link once `sample: true` is gone. |

Your name is also painted on the ship's hull, and your role, email, links and location run across the radio's display. Both read these files, so the live site needs nothing else. The loading picture and the still view are photographs: after changing your name run `npm run dev`, then `node scripts/ship-stills.mjs`.

## Links: `content/links.ts`
One line for each link, in the order they should appear: `{ label: 'GitHub', url: 'https://github.com/yourname' }`. Items marked as samples are listed as "address not set" and cannot be clicked.

## Projects: `content/projects.ts`
The order in the file is the order on the star finder, in the list and in "Next project". Four to nine projects suit the finder best.

- `slug` becomes the address: `slug: 'ledger'` is `/projects/ledger`. Use small letters, numbers and hyphens. Changing it breaks links people have saved.
- `kind` is two to four plain words beside the name on the opening screen, such as "Night bus timetable". Optional.
- `problem` is best kept to one or two sentences: it is read before the picture.
- `image` is the picture in the finder and at the top of the case study. Use 16:10, about 1600 × 1000, WebP or JPEG, below 200 KB. Put it in `public/content/projects/`. `alt` describes the picture for people who cannot see it.
- `gallery` takes any number of further images, each with an optional `caption`.
- `liveUrl` and `sourceUrl` are optional. Their buttons exist only when you set them.
- `outcome` and `team` are optional. Leave `outcome` out rather than claim a result you cannot back up.
- To remove a project, delete its block, then remove its slug from `log.ts` and `skills.ts`. The check names every place you missed.

## Education and experience: `content/log.ts`
Each entry has `tab`: `education`, `roles`, `awards` or `certifications`. A tab with no entries is not shown.

- Dates are `'2024'` or `'2024-05'`. Leave `end` out for a single date. Use `end: 'present'` for something ongoing.
- `projects: ['ledger']` adds "Led to Ledger" with a link.
- `url` adds a "Credential" link that opens in a new tab.

## Skills: `content/skills.ts`
`projects` lists the slugs where you used the skill. It decides which marks light on the star finder. The drawer has eight tools, matched to the first eight skills in order.

## Albums: `content/albums.ts`
- `id` is the address (`/albums/busyhead`) and what the playlist refers to with `vinylId`.
- `palette` is three colours: main, second, detail. They colour the back of the sleeve and, when there is no cover, a drawn front. `labelColor` colours the record label.
- For a real cover, put a square image (about 1000 × 1000) in `public/content/covers/` and add `coverPath: '/content/covers/my-album.webp'`.
- `tracks` is optional and appears on the back of the sleeve.
- `favoriteTrack` and `note` are optional. The favourite is set in bold on the sleeve and listed on the page.
- `pressing` is a real coloured edition: `name`, `detail` (format, shop or run), `style`, `colors` and `source` (where it was looked up, not shown). `style` is `solid`, `clear`, `splatter`, `marble`, `wave` or `split`; the first colour is the vinyl, the others are the pattern. Leave `pressing` out for black vinyl.
- The first album in the file that no playlist track links to stands on the desk. The crate holds about 25 more.

## Manga: `content/manga.ts`
The order in the file is left to right on the shelf. `spineMm` is the thickness in millimetres and `sizeMm` the width and height of the cover. `palette` is jacket, lettering, detail. `favoriteArc`, `volume` and `note` are optional. Keep `note` free of spoilers.

`jacket` is the start of four picture names in `public/content/covers/`. For `jacket: '/content/covers/monster-1'` they are:

- `monster-1.webp`, `monster-1-spine.webp`, `monster-1-back.webp`: the three sides, all of the same height (1040 px here)
- `monster-1-sheet.webp`: back to back in small, in the order front, spine, back, 512 px high. The shelf uses it until a volume is chosen.

`python -P pipeline/manga_jackets.py <folder with the scans> [one book]` makes all four, for every book or just the one named. Without `jacket` a cover is drawn from `palette`.

## Playlist: `content/playlist.json`
This file is display only. The site never contacts Apple Music and plays nothing.

```json
{
  "title": "Late desk",
  "description": "One or two sentences. Optional.",
  "coverPath": "/content/playlist/cover.webp",
  "appleMusicUrl": "https://music.apple.com/...",
  "tracks": [
    { "title": "Song", "artist": "Artist" },
    { "title": "Song on a record you own", "artist": "Artist", "vinylId": "busyhead" }
  ]
}
```

- **Change the cover:** save a square image (about 1000 × 1000) over `public/content/playlist/cover.webp`, or save it under another name in that folder and change `coverPath`. If the old picture still shows, reload with Ctrl or Cmd, Shift and R.
- **Edit a track:** change its `title` or `artist`.
- **Reorder:** move the whole `{ ... }` line. Numbers and the track count come from the order, so there is nothing to renumber.
- **Add or remove:** add or delete a `{ ... }` line. Every line except the last ends with a comma.
- **Link a track to a record:** set `vinylId` to the `id` of an album in `content/albums.ts`. The track then shows "Find on shelf".
- **Apple Music link:** in Apple Music choose Share, then Copy Link, and paste it as `appleMusicUrl`. Leave it as `""` for no link.
- Delete the `"sample": true` line when the list is yours.

If something is wrong, the page still opens. The browser console and the content check say what was left out, for example: `track 3 ("Ice Road, Evening") has vinylId "busy-head", but no album in content/albums.ts has that id.`

## Résumé PDF
1. Save the file as `public/content/resume.pdf`.
2. In `content/site.ts` set `resumePdf: '/content/resume.pdf'`.

"Download PDF" appears on `/resume` only when the file is really there. The page itself is always built from your content, and its Print button gives a clean printed version.

## Contact form
There is no form until you have somewhere to send it. Set `contactEndpoint` in `content/site.ts` to an address that accepts a POST with JSON `{ "name", "email", "message" }` and answers with a 2xx status only after the message was delivered. The page says "delivered" only for that answer.

## Hide the samples
Build with `VITE_HIDE_SAMPLES=1` to leave out every item that still has `sample: true`.

- PowerShell: `$env:VITE_HIDE_SAMPLES='1'; npm run build`
- macOS, Linux, Git Bash: `VITE_HIDE_SAMPLES=1 npm run build`
- Or put `VITE_HIDE_SAMPLES=1` in a file named `.env.production`.

Sections with nothing left disappear together with their links. If `identity.ts` is still a sample, the name reads "Portfolio", so edit that file first.

## Where the project pictures came from
Screenshots: Ledger, Needle, Fallacy Sparring Partner, Auction System. Charts drawn from the project data: Supply Chain, HR Analytics. Map drawn from the live Citi Bike feed: Live City Dashboards. Diagrams of the method: Vani Stream, DCF Valuation. A real screenshot of the DCF model or a Power BI page would be better: save it over the file in `public/content/projects/`.

## Project pictures
`node pipeline/project_dashboards.mjs` draws the nine dashboards, or only the ones you name after it. Their numbers are in `pipeline/dashboards/data.json` and at the top of each picture in the script. The DCF picture uses made-up inputs and says so. When you change a picture, change its description in `content/projects.ts` too.

## Copy keys on the radio
The radio has a key for the email address and for each link in `content/links.ts`, four at most. The contact page has the same buttons. The sound of the press is the recording `key`.

## The access card and the sounds

The card on the drawer is drawn in `src/objects/badgeArt.ts` from `content/identity.ts`: name, role, place, `line` and email. Give `portrait` a photo of yourself and it replaces the picture of the ship.

Every sound is a recording in `public/sounds`, listed in `src/shared/sounds.json` with the text it is made from and its loudness.
