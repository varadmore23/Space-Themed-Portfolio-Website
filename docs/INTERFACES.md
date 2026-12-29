# Module entry points (what src/main.ts imports)

| Import | Shape |
| --- | --- |
| `src/scene/index.ts` | `loadCabin({ renderer, scene, quality }): Promise<{ nodes: Map<string, Object3D>, env: Texture \| null, dispose(): void }>`. Adds geometry, lightmaps, ambient/window lights. Must resolve with whatever loaded; reject only when nothing usable loaded. Also `STILL = { wide: '/assets/still-wide.webp', tall: '/assets/still-tall.webp' }` |
| `src/camera/rig.ts` | `rig: StageModule`. Follows `route`, `freeArea`, `reducedMotion`, `skipMove`; sets `moving` |
| `src/interaction/picking.ts` | `createPicker(canvas, camera): { pickable(p): () => void; dispose(): void }` |
| `src/interaction/Hotspots.tsx` | `<Hotspots />` HTML links positioned over objects in the cabin view; `updateHotspots(stage)` StageModule named `hotspots` |
| `src/objects/index.ts` | `objectModules: StageModule[]` (lamp first, then finder, log, badge, cabinet, chart, console, tray, sounds) |
| `src/collections/index.ts` | `collectionModules: StageModule[]` (vinyl, turntable, manga, webb) |
| `src/collections/ui.tsx` | `PlaylistPage`, `AlbumsPage`, `MangaPage`: Preact components, props `{ content: SiteContent; param?: string }` |
| `src/content/index.ts` | `content: SiteContent` (validated, samples filtered when `VITE_HIDE_SAMPLES=1`) |
| `src/ui/App.tsx` | `mountApp(root: HTMLElement): void` |
| `src/ui/kit.tsx` | `SampleTag`, `Panel` (`{ title, long?, crumbs?, dots?, children }`), `Crumbs`, `Dots`, `CopyButton`, `Picture`, `focusHeading` |
| `src/ui/tokens.css` | custom properties from docs/DIRECTION.md, base type scale |

## Panel layout
- `>= 900px`: the page docks right, 46vw (31 to 47rem), full height; its left edge is the arc of `.horizon`.
- `< 900px`: the page covers the lower 58% under the same arc. `long` (case study, résumé) scrolls over the picture. The menu button stays in the top right corner.
- UI writes the uncovered rectangle to `freeArea`; the rig centres the object there.

## Rules
- URL is the source of truth. Pages set the focus signals (`projectFocus`, `albumFocus`, `mangaFocus`) from the route; 3D reacts with `effect()` from `@preact/signals`.
- Every 3D action has an HTML control that writes the same signal.
- HTML works alone: when `isStill`, all pages still read completely.
- No audio of any kind, no playback vocabulary, no external requests.
- Your own dev server: `npx vite --port <yours> --strictPort`. Do not install packages, commit, or touch files you do not own. Do not spawn agents. Put scratch files and throwaway screenshots in `C:/Users/zerfe/AppData/Local/Temp/claude/s/254267107316/scratchpad/<your-role>/`.
- Playwright with Chromium is installed; for real GPU use `chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] })`.
