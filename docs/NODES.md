# GLB node names and file ownership

`pipeline/build.py` builds one Blender scene and exports `public/assets/cabin.glb`. Coordinates come from `src/shared/layout.json`.
Convert three.js (x, y, z) to Blender (x, -z, y). glTF export with +Y up converts back.

## Naming
- `stat_*`  static. Merged where sensible, has a second UV set (`TEXCOORD_1`) and is lit by the baked lightmap plus the live lamp.
- `dyn_*`   moving. Own origin at its hinge or axis. No lightmap: lit live by lamp, window light and the path-traced environment map.
- `anchor_*` empties for placement.

## Moving nodes
| Node | Origin and motion | Built by |
| --- | --- | --- |
| `dyn_lamp_base_arm`, `dyn_lamp_upper_arm`, `dyn_lamp_head` | nested joints: yaw+pitch, pitch, yaw+pitch. `anchor_lamp_bulb` child of head, pointing -Y local | scene |
| `dyn_finder_ring` | spins about its own local axis (Z in three.js) | scene |
| `dyn_finder_viewer` | plane 16:10, UV 0..1, front +Z: gets the project image | scene |
| `anchor_finder_ticks` | centre of ring; ticks are created at runtime | scene |
| `dyn_log_cover`, `dyn_log_pages` | cover hinge on spine; `dyn_log_page` plane for texture | scene |
| `dyn_badge` | rotates about Y, front and back faces separate materials `badge_front`, `badge_back` | scene |
| `dyn_drawer` | slides +Z 0.17 m out of the cabinet; foam insert included. `anchor_tool_0..7` | scene |
| `dyn_tool_0..7` | tools, child of drawer, lift +Y | scene |
| `dyn_chart` | paper sheet, hinge on its far edge; UV 0..1 | scene |
| `dyn_console_key` | one amber key, presses -Y 3 mm | scene |
| `dyn_platter` | spins about Y | collections |
| `dyn_lid` | smoked acrylic, hinge at rear, authored open 62 degrees | collections |
| `dyn_tonearm` | always parked | collections |
| `dyn_webb` | whole telescope above the pedestal, tilts about X; children `dyn_webb_segment_00..17` | collections |
| `dyn_pedestal_front`, `dyn_pedestal_left`, `dyn_pedestal_right` | hinged leaves that unfold; `dyn_catalog` plane inside | collections |
| `anchor_crate`, `anchor_shelf` | origin where runtime sleeves and books are placed (left, bottom, front) | collections |

Runtime-built from content (three.js, not GLB): vinyl sleeves, records, manga volumes.

## Ownership
| Path | Owner |
| --- | --- |
| `src/main.ts`, `src/shared/{contract,store,router}.ts`, `src/exterior/*`, `index.html`, configs, `docs/DIRECTION.md` | integration lead |
| `pipeline/{build,lib,materials,cabin,bake,hero}.py`, `src/scene/*`, `src/shared/layout.json`, `public/assets/*` | scene and lighting |
| `src/camera/*`, `src/interaction/*`, `src/objects/*`, `src/shared/stations.ts` | camera and interaction |
| `content/*`, `src/content/*`, `src/ui/*`, `public/content/projects/*`, `pipeline/project_art.py`, `scripts/check-content.mjs`, `docs/CONTENT.md` | portfolio and content |
| `src/collections/*`, `pipeline/collections.py`, `public/content/{covers,playlist}/*` | music and collections |
| `tests/*`, `playwright.config.ts`, `docs/QA.md` | QA and performance |

## Added in the second round
| Node | Use |
| --- | --- |
| `dyn_webb_spin` | Turntable under the telescope, turns about Y. Parent of `dyn_webb` |
| `dyn_webb_pallet_fore`, `_aft` | Sunshield pallets, hinge about X |
| `dyn_webb_boom_left`, `_right`; `dyn_webb_tip_left`, `_right` | Booms scale along X; tips carry the spreaders |
| `dyn_webb_wing_left`, `_right`, `dyn_webb_tripod` | Mirror wings hinge about Y; secondary mirror extends along Z |
| `dyn_console_screen` | LED matrix plane, 96 x 18 lamps |
| ship.glb: `dyn_ring`, `anchor_port`, `ship_name`, `glow_*` | See `pipeline/ship.py` |
