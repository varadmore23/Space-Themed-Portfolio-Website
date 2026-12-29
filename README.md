# Varad More Portfolio

I'm Varad More, a data analyst and computer engineering student in Mumbai. My portfolio lives in The Listening Post, a cabin orbiting a black hole. The star finder holds nine projects, the flight log tracks my experience, and the radio has my contact details.

![The cabin with the star finder, Rocky, flight log, record crate and radio beneath the black hole](docs/screenshots/03-cabin.png)

Choose **Come aboard** to fly in. Drag or use the arrow keys to look around, then select an object or its label. **Esc** takes you back one level. For a direct route to the projects, [résumé](public/content/resume.pdf) or contact details, open **Menu**.

[Meet Rocky](#meet-rocky) · [Cabin tour](#cabin-tour) · [On mobile](#on-mobile) · [Run locally](#run-locally)

## Meet Rocky

Look between the brass star finder and the flight log. Click or tap the five-limbed visitor from *Project Hail Mary* to zoom in. Rocky raises two arms and calls out **“Amaze! Amaze! Amaze!”** Each word lights up on the beat, and the exclamation marks bounce. Select Rocky again to replay the greeting.

![Rocky raises two arms as the three amber dot-matrix captions appear](docs/screenshots/15-rocky.png)

The [model](src/objects/rockyModel.ts) uses layered stone plates and a shared texture. The [animation](src/objects/rocky.ts) keeps the supporting claws planted as Rocky shifts his weight. The greeting loads on demand, and the captions follow the Web Audio clock. With sound off, the captions still play. Reduced motion keeps Rocky still.

## Cabin tour

Select a screenshot to see it at full size. The sections below follow the order in **Menu**.

| Menu | Projects |
| --- | --- |
| ![Navigation and controls for the cabin view and sound](docs/screenshots/19-menu.png) | ![The star finder beside the list of nine projects](docs/screenshots/20-projects.png) |
| Jump to any section, switch views or mute the cabin. | Turn the brass ring to preview a project, then select its display to read the case study. |
| **Résumé** | **About** |
| ![Résumé with download and print controls](docs/screenshots/21-resume.png) | ![Crew badge, open drawer and skill filters](docs/screenshots/10-drawer.png) |
| Read the résumé, print it or [download the PDF](public/content/resume.pdf). | Flip the crew badge or select a skill to find projects that use it. |
| **Experience** | **Contact** |
| ![Open flight log beside the Education tab](docs/screenshots/17-flight-log.png) | ![Radio console beside the email address and profile links](docs/screenshots/11-radio.png) |
| Turn the logbook pages for education, roles and certifications. | Press an amber key on the radio to copy an email address or profile link. |
| **Albums** | **Manga** |
| ![Record crate and album covers](docs/screenshots/22-albums.png) | ![Books on the shelf beside the manga list](docs/screenshots/24-manga.png) |
| Browse 23 records, inspect a sleeve or turn the vinyl. | Choose from 10 volumes and drag a book to see its spine and back cover. |
| **Playlist** | **Guide** |
| ![Deployed Webb telescope beside the track list](docs/screenshots/06-webb-playlist.png) | ![Desk chart and checklist of cabin stations](docs/screenshots/23-guide.png) |
| Explore the 20-track playlist. **Find on shelf** opens a matching record. | Check the cabin map to see which stations you've visited. |

### On mobile

| Opening | Cabin | Menu | Rocky |
| --- | --- | --- | --- |
| ![Opening with the name below Menu](docs/screenshots/12-phone-opening.png) | ![Cabin on a phone](docs/screenshots/25-phone-cabin.png) | ![Mobile navigation](docs/screenshots/26-phone-menu.png) | ![Rocky greeting the visitor](docs/screenshots/16-phone-rocky.png) |
| **Project** | **Résumé** | **Albums** | **Contact** |
| ![Supply Chain KPI Tracker on mobile](docs/screenshots/13-phone-project.png) | ![Mobile résumé and PDF link](docs/screenshots/27-phone-resume.png) | ![Record crate and mobile album list](docs/screenshots/28-phone-albums.png) | ![Radio on mobile](docs/screenshots/14-phone-radio.png) |

<details>
<summary><strong>More screenshots</strong> · Boarding, case study, collections and side tray</summary>

| Approaching the ship | Flying aboard |
| --- | --- |
| ![The spacecraft against the glowing accretion disc](docs/screenshots/01-opening.png) | ![Streaks of light surround the docking port](docs/screenshots/02-warp.png) |
| **Supply Chain KPI Tracker** | **Webb unfolding** |
| ![Delivery analysis and dashboard in the star finder](docs/screenshots/04-project.png) | ![Webb model partway through deployment](docs/screenshots/05-webb-unfolding.png) |
| **Vagabond on hover** | **One Piece** |
| ![Vagabond tipped forward on the shelf](docs/screenshots/08-manga-hover.png) | ![One Piece volume one held up for inspection](docs/screenshots/09-manga.png) |
| **The Great Impersonator** | **Side tray** |
| ![Gold vinyl and sleeve](docs/screenshots/07-vinyl.png) | ![Planet cradle, gyroscope and gravity well](docs/screenshots/18-side-tray.png) |

The tray sits to the right of the radio. Pull back a planet, spin the gyroscope or drop a marble into the gravity well.

</details>

[Browse all 28 screenshots](docs/screenshots)

## Run locally

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

Open [the ship](http://127.0.0.1:5190/) or [skip straight to the cabin](http://127.0.0.1:5190/?inside). The portfolio pages load first, then Three.js adds the interactive scene. Choose **Still view** in the menu or append `?still` to a route to browse without WebGL. The menu also controls sound.

### Build and test

```sh
npm run build
npx playwright install chromium
npm test
```

The build checks TypeScript, bundles the site and validates content references. Playwright covers navigation, the opening flight, cabin interactions and Rocky's timed captions. See [QA notes](docs/QA.md) for earlier performance measurements.

To refresh the gallery, run `npm run preview` after building. In a second terminal, run the [capture script](scripts/screenshots.mjs) with GPU-enabled Chromium on Windows.

```sh
node scripts/screenshots.mjs
```

To retake only Rocky's desktop and phone views, run `node scripts/screenshots.mjs http://127.0.0.1:4190 15-rocky 16-phone-rocky`. The script clicks or taps Rocky and waits for the third caption.

For static hosting, publish `dist/` and route unknown paths to `index.html` so direct links such as `/projects/supply-chain-kpi-tracker` and `/rocky` work on refresh.

## Edit the portfolio

The [content guide](docs/CONTENT.md) covers the files in [content/](content), the images and PDF in [public/content/](public/content), and the optional contact endpoint. Set `VITE_HIDE_SAMPLES=1` to omit entries marked `sample: true`.

| Directory | Purpose |
| --- | --- |
| [src/ui](src/ui), [src/content](src/content), [src/shared](src/shared) | Preact pages, content loading, signals, routes, layout and sound |
| [src/exterior](src/exterior), [src/opening](src/opening) | Black hole rendering, spacecraft and flight into the cabin |
| [src/scene](src/scene), [src/camera](src/camera), [src/interaction](src/interaction) | Baked lighting, live shadows, camera travel and object selection |
| [src/objects](src/objects), [src/collections](src/collections) | Rocky, desk instruments, records, books and the Webb model |
| [pipeline](pipeline) | Blender and Cycles tools for the cabin and a [texture generator for Rocky](pipeline/rocky.py). The [asset pipeline](docs/PIPELINE.md) is optional for running the site. |

## Credits and license

- The project uses [Apache License 2.0](LICENSE). Third-party artwork, characters and recordings belong to their respective owners.
- Rocky is from Andy Weir's *Project Hail Mary*. The Three.js model was built for this site from visual references. The greeting uses a supplied [audio clip](public/sounds/amaze.mp3).
- The site uses Three.js, Preact and Preact Signals. Fontsource supplies Doto for names and captions, Newsreader for body text and Archivo for printed objects. The fonts use the SIL Open Font License.
- The black hole and Webb model draw on NASA's descriptions of the accretion disc and telescope. The cabin concept was inspired by the public description of [Kayzee XP](https://github.com/lefotugrapher/kayzee-xp).
- Album and manga artwork comes from Apple Music, Apple Books, the Cover Art Archive, Amazon and the publishers. The playlist cover is from Apple Music. The site displays track information and links to Apple Music for playback.
- The backs of *Orb*, *Smoking Behind the Supermarket* and *Oshi no Ko* were laid out from the fronts. The spine of *Delicious in Dungeon* uses the original artwork. The other nine spines use lettering and colours from the covers.
