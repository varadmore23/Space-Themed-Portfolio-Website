# Scene pipeline

One Python script builds the cabin, bakes its light and exports the web assets. Nothing is downloaded: geometry, textures and the paper chart are all generated.

## Reproduce

```
python -m venv ../blender-env                       # Python 3.13; keep it outside the repository
../blender-env/Scripts/pip install bpy==5.2.6 pillow numpy
npm install
../blender-env/Scripts/python pipeline/build.py      # geometry, lightmaps, environment, GLB
node scripts/sleeve-art.mjs                          # first sleeve for the stills; needs npm run dev
../blender-env/Scripts/python pipeline/hero.py       # the two path-traced stills
```

| Command | Use |
| --- | --- |
| `build.py --no-bake` | Fast geometry check. Removes the lightmaps, because their UVs change with the geometry. The cabin then runs on a plain fallback light. Always finish with a full build. |
| `build.py --env` | Re-renders only `env.webp`, for changes to lights or materials that do not touch geometry |
| `build.py --samples 64` | Quick, noisier bake |
| `hero.py --preview wide finder webb --width 720` | Small PNGs in `node_modules/.cache/listening-post` |
| `LP_CPU=1` | Force CPU rendering |

## Versions and device

| | |
| --- | --- |
| Blender as a Python module | `bpy` 5.2.6 LTS, Cycles |
| Device really used | OptiX on an NVIDIA GeForce RTX 3050 Laptop GPU (4 GB). `build.py` prints it and stores it in `public/assets/scene.json` |
| Fallback | CUDA, then CPU |
| Image denoiser | OpenImageDenoise for the environment and stills. Lightmaps use the edge-aware filter in `bake.py`, which never mixes UV islands |
| Export | glTF, then glTF-Transform 4.5.1 with meshopt and webp. The decoder is bundled from `three`; there is no CDN |

## Files

| File | Job |
| --- | --- |
| `pipeline/lib.py` | Shape helpers in three.js axes. Its docstring is the manual |
| `pipeline/materials.py` | PBR library and generated surface textures |
| `pipeline/cabin.py` | Shell, window, desk, finder, lamp, log, cabinet and tools, badge, chart, console, cables |
| `pipeline/collections.py` | Turntable, crate, shelf, Webb telescope (loaded by path, since the name clashes with the standard library) |
| `pipeline/build.py` | Runs both, merges static parts, bakes, exports, optimises |
| `pipeline/bake.py` | Lights, lightmap UVs, bakes, environment |
| `pipeline/hero.py` | Stills and previews |
| `pipeline/ship.py` | The ship in the opening, about 465,000 triangles. Separate from the cabin: `python -P pipeline/ship.py` takes about 50 s, most of it baking ambient occlusion into the vertex colours (`--fast` skips that) |
| `pipeline/shipkit.py` | The hard-surface kit it is built with: surfaces cut into separate armour plates, open bays with machinery, windows, pipes, the panel texture |
| `scripts/ship-stills.mjs` | Photographs the live opening for its loading picture. Run it after changing the ship. These two pictures are browser renders, not path traced |
| `src/scene/index.ts` | Loads everything in the browser |

## How the light is split

| Light | Static parts (`stat_*`) | Moving parts (`dyn_*`, sleeves, books) |
| --- | --- | --- |
| Task lamp, direct | live shadow-casting spotlight | the same live spotlight |
| Task lamp, bounced | lightmap | environment map |
| Window glow, ceiling strip, rear fill panel, practicals | lightmap | environment map, plus two weak live directional lights without shadows |
| Exterior | live shader | live shader |

- The lamp's direct light is never baked. It is baked with Cycles' indirect pass only, so no lamp shadow exists in any texture.
- Every `dyn_*` part is hidden while baking, so nothing that moves leaves a shadow behind.
- Fixed parts do leave soft window and fill shadows from other fixed parts, such as the cabinet on the desk.
- The bounce is baked for the lamp's resting pose. It does not change when the lamp turns to another object. The bounce is small, because the room is dark.
- `bake.py` and `hero.py` read the lamp's brightness and cone from `src/objects/lamp.ts`, and the camera pitch and field of view from `src/shared/stations.ts`. Rebuild after changing them.
- Baked parts ignore directional lights and the environment's diffuse part, so no light is counted twice.
- Lightmaps are sRGB webp with dither. Linear light is the decoded texel times the `scale` in `scene.json`, times pi for three.js.

## What was path traced

| Asset | Path traced? |
| --- | --- |
| `lm-room.webp`, `lm-desk.webp` | Yes, Cycles. 512 samples for lamp bounce, 384 for the other lights |
| `env.webp` | Yes, Cycles, 256 samples, denoised. Captured above the desk at (0, 1.1, 0) |
| `still-wide.webp`, `still-tall.webp` | The room, yes: Cycles, 512 samples, denoised. The black hole behind the glass is a picture rendered by the site's own shader, not by Cycles. Books and sleeves are stand-ins, not your content |
| Live lamp light and shadows | No. Rasterised with a shadow map |
| Live reflections | No. Lookups in the path-traced `env.webp`, so they do not show nearby objects moving |
| Exterior black hole | Not by Cycles. See `src/exterior` |

The room's window light is an area light that takes its average colour and power from `blackhole-plate.webp`. It is then warmed and made 11 times stronger so the cabin is readable. The rear fill panel is also there for readability. Both are artistic choices, not physics.

`blackhole-plate.webp` is an input for the pipeline only. The site never requests it. To keep it out of the published folder as well, move it to `pipeline/blackhole-plate.webp`; the scripts look there first.
