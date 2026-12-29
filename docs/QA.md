# QA and performance

Measured on 27 December 2026 with the final room assets.

## Ninth round: tray, access card, logbook leaves, recorded sound, 28 December 2026
- The tray has no name on the desk and no entry in the menu or guide. A click goes to it; names show under the pointer or with keyboard focus (`src/ui/pages/CloseUp.tsx`).
- The small robot on the desk was removed, with its page and its voice.
- A marble in the gravity well takes 3.9 seconds from rim to hole, circles as fast as the slope allows, and its recording stops when it drops.
- The logbook has a leaf for every section and turns it (`src/objects/leaves.ts`).
- All synthesised sounds are gone. The site plays ElevenLabs recordings from `public/sounds`, listed in `src/shared/sounds.json`; they were trimmed and levelled by measurement. The telescope unfolds in 6.2 seconds to one recording of that length. The marble's sound follows its speed, so `FALL` in `src/objects/tray.ts` has to match it. `scripts/make-sounds.mjs` can make them again with an API key; it has not been run against the service. Sound can be switched off in the menu.
- The bar code on the card is Code 128 of the email address. It has not been tried with a scanner.

## Eighth round: shadows, corner menu, crew card, toys and click, 28 December 2026
- Shadows: the lamp's shadow used to be redrawn only 4 or 20 times a second during slow and medium moves, so it lagged and jumped. It is now redrawn in every frame in which something moves, and never at rest. A test counts both.
- The bar at the bottom is gone on wide screens and phones. Menu stands in the top right corner of every page, with View ship beside it in the cabin. In the still view, which has no names over the desk, the sections are listed under the name.
- The copy sound is a key going down and coming back up, about 0.1 s, with no notes. Peak 0.54 of full scale, no higher when pressed quickly. It was measured, not heard.
- The toys and Quibb are original models built in `src/objects/toys.ts`. The mug moved right to make room.
- Tests: 133 page tests, 34 cabin tests and 14 opening tests passed.
- Speed in installed Chrome on the RTX 3050, 1536 x 776 at 125%: median frame 8.3 to 8.8 ms on every page and while moving; averages of 66 to 120 fps in a noisy run, single frames up to 208 ms on first opening. Redrawing the shadow in every frame made no difference above that noise. It was not measured on the Intel chip, where one redraw used to cost 6 to 8 ms, so moves are likely to be heavier there.
- The still pictures were not rendered again: they show the old badge and no toys.

## Seventh round: manga, telescope, dashboards and copy keys, 28 December 2026
- Tests: 130 page tests, 31 cabin tests and 14 opening tests passed. New ones: a volume tips forward and returns, a chosen volume turns by button, click and drag, the telescope stands still, every contact detail has its own copy button, each radio key copies its own detail, and sound only follows a press.
- Frame rate in installed Chrome, 1536 x 776 at 125%, now on the NVIDIA RTX 3050 (earlier rounds were on Intel Iris Xe, so the figures cannot be compared): 120 fps on every page at rest, 90 to 119 fps while moving between pages. Single long frames of up to 283 ms remain when an object first opens. The new parts were not measured on the Intel chip.
- The copy sound peaked at 0.22 of full scale in Chrome and was then made 1.6 times louder. It was measured, not heard.
- A static copy of the feeds is used for the Live City Dashboards picture; the traffic feed had stopped on 11 December.

## Sixth round: lag in installed Chrome, 27 December 2026

Chrome gives the page the Intel Iris Xe, which drives the screen, not the RTX 3050. All earlier frame times were forced onto the RTX, so they missed the lag. Window 1536 x 776 at 125% scaling, 120 Hz screen.

What cost the time, and what changed:

- The black hole's gas took about 17 ms per picture. Its pattern is now worked out once and looked up, drawn in one pass, spread over several frames, and skipped while out of view (`src/exterior`).
- The lamp's shadow was redrawn every frame (6 to 8 ms). It is now redrawn when something moves, and a few times a second for the telescope's slow drift (`src/scene/shadows.ts`). Chips without their own memory use a 2048 shadow map instead of 4096.
- The part of the cabin under an open page is no longer drawn (`src/stage.ts`).
- The playlist built a shader while opening (about 118 ms). It is now built during loading (`src/collections/webb.ts`).

Tests on the final build: HTML 123 of 123, cabin 31 of 31, opening 12 of 12. New tests check the edge of the undrawn area at every size, and that the shadow rests when nothing moves.

One tab crash in installed Chrome during the last measurement, with the window hidden, is unexplained; an earlier one happened inside a timing script. The same steps then ran 13 times on this build and 13 times on the previous one, half of them hidden, without a crash.

## Fourth round: the owner's own content, 27 December 2026

| Suite | Passed | Failed |
|---|---|---|
| HTML (pages, journeys, playlist, resilience) | 123 | 0 |
| 3D on the GPU: cabin | 25 | 0 |
| 3D on the GPU: opening | 12 | 0 |

Three 3D tests failed in the full run and passed after the tests themselves were corrected (a fifth manga that no longer exists, and a button in the playlist measured as if it were in the site header).

- No playlist track is on a listed album, so the "Find on shelf" journey is tested by linking the last track as the page loads.
- Opening on the RTX 3050, 1440 x 900: ship on screen 3.7 s, frames 8.3 ms median and 9 ms worst outside, 17 ms worst during the flight. Everything loaded: 13.9 MB.
- Two browsers drawing the cabin at once on the 4 GB card crashed one page. The same pages, and more, ran alone without a problem.

## Earlier results
| Suite | Passed | Failed |
|---|---|---|
| HTML (pages, journeys, playlist, resilience) | 100 | 0 |
| 3D on the GPU: cabin | 25 | 0 |
| 3D on the GPU: opening, warp, telescope, books, radio | 7 | 0 |

Final build of the second round, 27 December 2026, afternoon.

## Second round: the opening and the new motion

One run each, 1440 x 900, headless, cold shader cache, files served from localhost. Frame times in ms, median / 95th percentile / worst.

| | RTX 3050 | Iris Xe |
|---|---|---|
| First paint | 660 | 240 |
| Ship on screen | 5622 | 4418 |
| Outside | 8.3 / 8.5 / 9 | 8.4 / 16.7 / 42 |
| Flight and arrival | 8.3 / 8.5 / 42 | 8.4 / 24.9 / 25 |
| Telescope unfolding, including the page change (measured before the ship was rebuilt) | 8.4 / 16.8 / 133 | 16.8 / 33.4 / 133 |

`node tests/perf-opening.mjs [--integrated]` repeats the opening rows. The whole site is about 11.8 MB, 7.6 MB of it the ship (4 MB if the host compresses it); its loading picture covers the wait. The tables further down are from the first round, before these changes.

## Fixed after the first full run

1. Choosing Still view while the cabin loads is now respected, also when switching back and forth (`src/main.ts`).
2. The black hole is complete before the poster gives way, with a 4 s limit for slow GPUs (`src/stage.ts`).
3. The extended Latin font (83 KB) no longer loads on every page (`src/ui/tokens.css`).
4. The guide no longer ticks itself (`src/objects/chart.ts`).
5. The flight log text sits clear of the ribbon (`src/objects/log.ts`).

## Known and left as is

- The right wall, shelf and crate are close to black in the opening shot. Deliberate: it keeps the window and star finder in charge.
- On integrated graphics with a CPU four times slower, the opening view drops to about 15 frames a second. The still view is the way out there.
- A browser tab crashed three times during development, on a machine running several GPU browsers at once. The likely cause was the shader that took 13 s to compile. It has not crashed since that was fixed, and five loads in a row are now tested, but the cause was not proven.

## Fixed during the build, now covered by tests

- Disc shader compile. In an isolated page it took 14.6 s; one variant with a single call site took 2.1 s. The shipped split starts from a cold browser in the time shown above.
- Header text over the live picture fell to 1.9:1 on desktop and 1.7:1 on the phone. It now passes 4.5:1.
- Record sleeves passed through each other in one view.
- A drawer button did nothing. It was removed.
- Seen in earlier screenshots and gone in later ones: black teeth on the photon ring; an overexposed Webb mirror and a ragged sunshield.

## Performance

Chromium from Playwright 1.62, headless, D3D11, i5-12500H. Built files served from localhost, browser cache off, no network throttling. One run per row. The machine was not otherwise under test load.

### Startup from `/`, in ms

Final build, one cold run each, cabin and black hole complete together: 4.7 s on the RTX 3050 and 4.9 s on the Iris Xe, first paint 0.8 s and 0.3 s, 3,875 KB in total. The table below is from the build before the last fixes, when the cabin appeared first and the window filled in later.

| GPU | Run | First paint | Cabin visible | Black hole complete | Longest block |
|---|---|---|---|---|---|
| RTX 3050 | Desktop 1440 x 900 | 536 | 2912 | 4151 | 518 |
| RTX 3050 | Desktop, CPU 4x slower | 1236 | 12797 | 17823 | 2480 |
| RTX 3050 | Phone size, DPR 3 | 592 | 3054 | 4308 | 673 |
| Iris Xe | Desktop 1440 x 900 | 288 | 3378 | 4777 | 724 |
| Iris Xe | Desktop, CPU 4x slower | 852 | 7939 | 10496 | 1217 |
| Iris Xe | Phone size, DPR 3 | 260 | 2722 | 4159 | 648 |

A real connection adds the download time of the transfer below.

### Transfer

First screen (HTML, CSS, script, fonts): 245 KB, of which 206 KB are fonts. Everything including the cabin: 3991 KB.

Largest files: cabin.glb 3118 KB, three-TKsK0Ny_.js 160 KB, lm-desk.webp 151 KB, still-wide.webp 103 KB, lm-room.webp 97 KB, archivo-latin-standard-normal.woff2 91 KB, archivo-latin-ext-standard-normal.woff2 83 KB.

### Frame time, median / 95th percentile in ms

| View | RTX 3050, desktop | RTX 3050, 4x CPU | RTX 3050, phone size | Iris Xe, desktop | Iris Xe, 4x CPU | Iris Xe, phone size |
|---|---|---|---|---|---|---|
| `/` | 8.3 / 8.5 | 16.7 / 50 | 8.3 / 8.5 | 16.7 / 25.2 | 66.6 / 116.6 | 8.3 / 8.5 |
| `/projects` | 8.3 / 8.5 | 8.3 / 16.7 | 8.3 / 8.5 | 16.6 / 25.1 | 33.3 / 66.5 | 8.3 / 8.5 |
| `/log` | 8.3 / 8.4 | 16.7 / 49.8 | 8.3 / 8.5 | 8.5 / 25.1 | 24.9 / 33.4 | 8.3 / 8.5 |
| `/about` | 8.3 / 8.5 | 24.9 / 41.9 | 8.3 / 8.5 | 16.7 / 25.2 | 25 / 41.6 | 8.3 / 8.5 |
| `/albums/tin-lake` (sample, since replaced) | 8.3 / 8.4 | 16.7 / 41.8 | 8.3 / 8.5 | 8.4 / 25 | 24.8 / 33.3 | 8.3 / 8.5 |
| `/manga/crow-school` | 8.3 / 8.5 | 16.5 / 25.1 | 8.3 / 8.5 | 16.6 / 25.1 | 33.4 / 66.7 | 8.3 / 8.5 |
| `/playlist` | 8.4 / 19.5 | 8.5 / 25.2 | 8.3 / 8.5 | 16.6 / 25.1 | 33.5 / 83.2 | 8.3 / 8.5 |
| `/contact` | 8.3 / 22.4 | 8.5 / 25 | 8.3 / 8.5 | 16.6 / 25.1 | 41.7 / 99.9 | 8.3 / 8.5 |
| `/guide` | 8.4 / 17.5 | 8.5 / 25.1 | 8.3 / 8.5 | 16.6 / 25.1 | 16.7 / 33.3 | 8.3 / 8.5 |

Draw calls and triangles, desktop:

| View | Draw calls | Triangles |
|---|---|---|
| `/` | 347 | 319,518 |
| `/projects` | 218 | 271,960 |
| `/log` | 128 | 244,344 |
| `/about` | 176 | 220,566 |
| `/albums/tin-lake` (sample, since replaced) | 122 | 200,774 |
| `/manga/crow-school` | 168 | 177,448 |
| `/playlist` | 186 | 266,878 |
| `/contact` | 157 | 253,900 |
| `/guide` | 151 | 232,836 |

At 4x CPU slowdown the quality control lowers the pixel ratio to 0.8. The phone rows use the low quality level with the pixel ratio capped at 1.5.

### Caveats

- Headless Chromium paced frames at about 120 Hz here (8.3 ms). A real display can differ, so read 8.3 as "kept up", not as the cost of a frame.
- "Phone" is a phone-sized viewport on a laptop GPU. It says nothing about a phone's GPU, heat or memory. No real phone was tested.
- CPU throttling slows the page's main thread, not the GPU.
- Single runs vary. Treat differences of a few hundred ms at startup as noise.

## Running it

```
npm run build
npx playwright test --project=html
npx playwright test --project=gpu --no-deps --shard=1/4    # then 2/4, 3/4 and 4/4
node tests/perf.mjs http://127.0.0.1:4190 --run=desktop    # or cpu4, phone; add --integrated
```

Playwright starts `vite preview` on 4190, or uses `QA_URL` when set. `perf.mjs` needs a preview that is already running. Do not rebuild while a suite runs: file names change and open pages get 404s.

Time: the HTML suite took 33 to 62 s; the four GPU parts took 41, 35, 55 and 26 s. The whole suite is therefore well over the one-minute target; loading a cabin in a fresh browser is the slow part.

## What is covered

- Every address at desktop size; on tablet and phone all kinds of page, with one album and one volume standing for the rest. Title, one `h1`, no overflow, no covered or overlapping controls, 44 px touch targets, no console errors.
- One click from the first screen to a project; Back, Escape and Back to cabin with focus restored; one full keyboard journey; the menu dialog.
- Playlist from its file (order, count, bad record link, broken JSON, Apple Music addresses), résumé action hidden without a file, copying each contact detail.
- No request left the local server in any test. No audio file, video or iframe, no playback words in controls, and no sound object before a copy button is pressed.
- Reduced motion, no WebGL, lost context and retry, slow and missing `cabin.glb`, cold start within 15 s, five loads in a row.
- In 3D: all nine names over the desk by real click, names never covering each other at six window sizes, every name reachable by dragging on a phone, objects clicked in the canvas, sleeve, book, record, telescope, drawer, lamp, the wall hiding the disc, camera travel and skip.

## Not covered

- Clicking every single sleeve, volume and tool in the canvas. Each kind was clicked, not each item.
- Firefox, Safari, a visible browser window, screen readers, real phones, slow networks.
