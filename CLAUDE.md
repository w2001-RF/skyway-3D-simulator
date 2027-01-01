# CLAUDE.md: SKYWAY · 3D flight simulator (Three.js)

## 1. Project summary
Single-page browser flight simulator, French UI ("SKYWAY · Simulateur de vol").
It started as a 3D truck/car scene and grew into:
- Civil flight sim: 7 civil aircraft (including the Mistral airliner and two seaplanes) + 12 military (Condor bomber, Alcyon flying boat, F-16, F-35, A-10, F-5, Mirage 2000, MiG-35, Su-37…), wind, gear, flaps, reverse thrust, navigation and flight planning, ILS / PAPI / meatball, radar and map, records.
- 6 drivable ground vehicles (car, sports car, SUV, pick-up, Hummer, armed Hummer) and living cities: traffic, traffic lights, pedestrians (§5c).
- 7 procedural maps (18–22 km play areas plus 6 km of surrounding terrain), sorted from easiest to hardest and switchable in the M window. Procedural cities (street grids, towers, houses, parks, roads) on every map; a coastal metropolis, a river plain and fjords among them. An aircraft carrier (catapult, arresting wires) sits on Vallée, Archipel and Fjords.
- Missions hub (J): pilot school (7 guided lessons), civil transport contracts (freight and passengers), combat campaign.
- Keyboard, touch/tilt and gamepad controls.
- Combat campaign: 9 missions in two series (air superiority, ground attack), enemy AI, guns/missiles/bombs/flares, scoring and stars.
- Online mode (U): one peer-to-peer session of up to 8 pilots, with no game server (WebRTC; discovery through public WebTorrent trackers), with voice chat between the pilots.
- Sound: synthesized engines (piston, fan, jet), wind, rolling, gear and crash sounds; a simulated control tower you talk to by radio (key 0, speech synthesis); animated crashes (§8).
- Hosted on GitHub Pages (`https://w2001-rf.github.io/skyway-3D-simulator/`) with SEO pages (guide, privacy), Google AdSense ad breaks, and an Expo / React Native app in `mobile/` that wraps the hosted game (see §9d).

Constraints the user set:
- Single HTML file, no downloaded assets.
- Three.js r128 from `https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js`.
- All textures procedural (canvas). All sounds are synthesized with Web Audio (no audio files); the tower voices use the browser's speech synthesis.
- Other external resources:
  - Google Fonts (JetBrains Mono, Rajdhani), with fallbacks.
  - Trystero (`@trystero-p2p/torrent@0.25.4`, ESM from jsDelivr), loaded with a dynamic `import()` only when the player first clicks « Rejoindre » in the online window.
  - Google AdSense (`pagead2.googlesyndication.com/pagead/js/adsbygoogle.js`), injected only when `ADSENSE_CLIENT` is set, over HTTPS, and never inside the mobile app (§9d).
  - Two official three.js r128 example scripts from jsDelivr (`three@0.128.0/examples/js/…`, same version as the core): `utils/BufferGeometryUtils.js` (merges aircraft parts per material) and `geometries/RoundedBoxGeometry.js`. The code checks `THREE.BufferGeometryUtils` / `THREE.RoundedBoxGeometry` and falls back to unmerged meshes / plain boxes when they fail to load.

## 2. File layout (current state)
The game is one file: `index.html`.
1. `<style>` + DOM: HUD panels, modals, toasts.
2. `<script>` **main engine**: world, physics, UI, navigation, records, wind, gear, aircraft types.
3. **Combat extension**, pasted before `</body>`: `<style>`, extra DOM, `<script>` IIFE.
   - It extends `AIRCRAFT` and **wraps global functions** (see §9).
   - Must load AFTER the main script.
4. **Online extension**: `<style>`, `#olModal`, `<script>` IIFE (see §9b). It loads after the combat extension and wraps the already-wrapped functions.
5. **School & transport extension**: `<style>`, `#msModal`, `#tutPanel`, `#ctPanel`, `<script>` IIFE (see §9c). It uses `window.SKYWAY_COMBAT` (API exported by the combat extension).
6. **Radio extension** (control tower ↔ pilot, §9e). Loads before the platform extension; wraps `onTouchdown`.
7. **Realism extension** (« EXTENSION RÉALISME », §4b): post-processing, water mirror, rain, lightning, vapour, spray, landing light. Wraps `renderFrame` and `onTouchdown`.
8. **Design extension** (`<style>` + `<script>` before the platform extension): Apple-style interface pass (§8, « Interface design »).
9. **Platform extension**, last before `</body>`: `<script>` IIFE for web ads and the mobile-app bridge (see §9d). It wraps on top of everything else.

Site files next to `index.html` (static, served by GitHub Pages; the game never loads them at runtime):
- `guide.html` (French player guide: features, aircraft, maps, controls, ILS/PAPI, missions, FAQ with `FAQPage` JSON-LD, two AdSense display slots) and `privacy.html` (privacy policy required by AdSense, AdMob and the app stores).
- `favicon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `manifest.webmanifest` (installable PWA, landscape, fullscreen).
- `og-image.png` (1200×630 share image: Métropole skyline + title), `hero.png` (same shot without text, guide header).
- `sitemap.xml`, `robots.txt`.
- `mobile/`: Expo SDK 58 app (see §9d and `mobile/README.md`).
- `desktop/`: offline Windows app (Electron, see §9f and `desktop/README.md`).
- `README.md`: project page for players and developers (French).

## 3. Conventions (critical, easy to break)
**Axes and headings**
- Units: meters, m/s, radians internally; km/h and degrees in the UI.
- Aircraft models face **+Z local**; local **+X is the LEFT wing**, −X the right wing.
- World heading `h`: forward = `(sin h, 0, cos h)`. Ground steering: right turn ⇒ `h` decreases.
- Compass: `compassOf(dx,dz) = atan2(-dx, dz)` in degrees. North = +Z, **East = −X**.
- `runwayHdg(ap) = wrap360(-ap.h/DEG)`.
- `bank = atan2(-right.y, up.y)` with right = local (−1,0,0). Positive bank = right wing down.
- Pitch keys (default): ↓ / 5 climb, ↑ / 8 dive (`I` inverts). `rotateX(-θ)` = nose up. `rotateZ(+θ)` = roll right. `rotateY(+θ)` = yaw left.

**Airport-local frame** (= Three `rotation.y = ap.h`)
- `toWorld(ap, lx, lz)`: `x = ap.x + lx·cos h + lz·sin h`, `z = ap.z − lx·sin h + lz·cos h`.
- `toLocal` is the inverse.

**Wind**
- `WX.from` = compass direction the wind blows FROM.
- Wind vector (toward) = `(sin b, 0, −cos b) · speed`.

**Three.js r128 gotchas**
- `cameraPosition` is only sent to Phong / Standard / Shader materials, not to Lambert / Basic (it stays 0 there): in shared chunks derive the camera from `viewMatrix` (see `fog_fragment`).
- `renderer.render` draws into the current target: call `setRenderTarget(null)` before a direct render when an earlier pass left its own target active.
- Object `lookAt` points local +Z at the target.
- For enemy orientation use `Matrix4.lookAt(pos+fwd, pos, up)`.
- InstancedMesh culling uses the geometry bounding sphere only: either set `frustumCulled = false` (`instanced()`), or give each mesh its own geometry clone with a hand-set `boundingSphere` (`buildTrees`).
- `ConeGeometry` apex is +Y; translate/rotate it as documented in the code.

**Ground layers:** `polygonOffset` factors go -1 (fields/clearing), -2 (asphalt), -3 (water, rubber deposits), -4 (paint), -5 (runway numbers).

**Colour management** (shim at the top of the main script, mimics three r152+; critical):
- With post-processing on (§4b) the scene is drawn in linear HDR (`renderer.toneMapping = NoToneMapping`) and the same ACES + grade runs in the composite pass; the rest of this list applies to direct rendering (Bas, or « Effets cinéma » off).
- Rendering is linear with `outputEncoding = sRGBEncoding` and ACES Filmic tone mapping (`EXPOSURE` 0.82). The ACES function is wrapped with a light grade (+8 % saturation, slight contrast, warm highlights) in `ShaderChunk.tonemapping_pars_fragment`.
- `Color.setHex/setStyle/setHSL` take **sRGB** and store linear; `getHex/getStyle/getHSL` return sRGB. `setRGB`, `fromArray` and raw float arrays are **linear**: convert with `.convertSRGBToLinear()` when the values are sRGB (e.g. palette arrays / 255).
- Every `THREE.CanvasTexture` defaults to `sRGBEncoding` (colour). Data textures (bump, detail multipliers, masks, noise) must set `t.encoding = THREE.LinearEncoding` (see `TEX.detail`, `skinTex` bump, `dataTex(…, linear = true)`).
- Additive, Points and Sprite materials get `toneMapped = false` automatically (`Material.setValues` hook); set it by hand on emissive "light" MeshBasic materials (`MAT.edgeLight`, `thrLight`, `alsLight`, lenses).
- A custom `ShaderMaterial` must end with `#include <tonemapping_fragment>` and `#include <encodings_fragment>` (and the fog chunks if `fog: true`), or it renders too dark.
- Fog is applied in linear space **before** tone mapping (the shim reorders `ShaderLib` fragment shaders) and the fog chunks are replaced by an atmospheric height fog (§4).
- r128's program cache key contains the **text** of `onBeforeCompile`, not the values it closes over: two materials built by the same function with different parameters silently share one shader. Set `customProgramCacheKey` (`makeWaterMat`, `facadeMat`, `streetMat`).
- Surfaces that must darken at night cannot be `MeshBasicMaterial` (paint, numbers, foam were moved to Lambert).
- r128 reuses one program per material: every `InstancedMesh` sharing a material must agree on having an `instanceColor` (call `setColorAt` on all of them), otherwise the frame throws `Cannot read properties of null (reading 'isInterleavedBufferAttribute')`.

## 4. World: maps, terrain, scenery
- Plane-center height on gear: `GEAR = 1.6`. Wheels bottom at −1.6 local.
- Runways 800 × 30 m.

**Maps (`MAPS`, `MAP_ORDER`, `MAP_DIFF`)**
- `MAP_ORDER` = easiest → hardest: fleuve, vallee (Facile), metro, archipel (Moyen), canyon (Difficile), fjords, alpes (Expert). `MAP_DIFF[id] = {lvl, note}`, `DIFF_NAMES`, `DIFF_COLS`; the map picker shows ●○ dots and the note is prepended to `#mapDesc`.
- Each map = `{name, desc, world, seed, haze, palette, clouds[lo,hi], trees, treeline, snow, fields, airports[], lakes[], cities[]?, road?, corridors?, river?, fjords?, heads?, relief(x,z,N)}`. `relief` is called as a method (`this` = the map), so it can read its own `river` / `fjords` polylines (`polyD(pts, x, z)` = distance to a polyline).
- `WORLD` (play area ±world), `ROAD_X`, `ROAD_LEN` (0 = no road) are `let`s set by `loadMap`.
- `AIRPORTS`, `LAKES`, `CARRIERS` are `const` arrays refilled in place by `loadMap`. Never reassign them.

  | id | name | world (±m) | relief | carrier |
  |---|---|---|---|---|
  | vallee | Vallée | 9000 | original 4 airports + lakes + road at the center (same coordinates as before), hills, ridges to ~1400 m north and east, coast to the west (+X) | PA1 at (8000, 300), heading 0 (parallel to the coast) |
  | alpes | Hautes-Alpes | 10000 | ridged peaks to ~3100 m, flat-floored valleys (`corridors`), glacier altiport GLA ~1700 m | — |
  | archipel | Archipel | 11000 | ocean with islands (`islands`), 1150 m volcano with a crater | PA1 at (0, −6200) |
  | canyon | Canyons | 10000 | 380 m plateau, terraced mesas, gorges with rivers below sea level | — |
  | fleuve | Plaine du Fleuve | 9000 | farmland plain at ~20 m, meandering river (`rz(x)` sine), gentle hills north and south; Fleuveville straddles the river | — |
  | metro | Métropole | 10000 | bay to the south, river polyline (`river`) through Grand-Lumière (metro, towers to ~290 m), hills and an 850 m mountain to the north-west | — |
  | fjords | Fjords | 10000 | 560–1500 m plateau cut by U-shaped sea channels (`fjords` polylines, walls ~900 m), deltas at 3 m at the fjord heads (`heads`), ocean to the west; one-way runways at the heads, straight-in approaches cut by the walls | PA1 at (8600, 2400), heading 0 |

- Airport `y`: a number, or `'auto'` = natural relief at the center (rounded, ≥ 0). Carrier entries have `carrier: true` and `y = DECK_Y`.
- City entry: `{name, kind: 'metro'|'city'|'town'|'village', x, z, r, y?, angle?, fill?}`. Without `y`, a city takes the height of an airport within `r + 1700` m (so both flattened areas match), else the rounded relief at its centre (≥ 1).
- `?map=<id>` overrides `DB.settings.map`. Combat levels always run on `vallee`.

**Terrain (`genHeights`, `TER`)**
- Seeded Perlin noise (`makeNoise(seed)` → `n2`, `fbm`, `ridge`), `mulberry32` RNG. Generation is deterministic per map.
- `naturalHeight` = `relief` + valley corridors (flat floor `w0`, blend to `w1`) + fade to −40 m beyond `world + MARGIN − 2600` (`MARGIN = 6000`: real terrain continues past the play area).
- `genHeights` then flattens:
  - lakes to `l.y`;
  - the road to 0;
  - each city disc (r + 40 m + one cell) to `c.y`, blending over 500 m, but only where the relief is above `SEA − 1`: rivers and bays stay water inside cities (quays), unless `fill: true` (fjord towns cut a terrace into the walls);
  - each airport rectangle (local lx −140…90, |lz| ≤ 740, plus one cell) to `ap.y`, blending over 650 m;
  - the sea under each carrier to at least −40 m.
- Before flattening, `sculpt()` adds fractal ridges (domain-warped, only on relief that is high and steep) then droplet erosion (deterministic, N²·0.55 drops); water is untouched. Nothing is raised under the runway approaches (7 km), and bumps under 40 m that poke into the 3° path within 3.5 km are shaved. After changing the relief, compare the clearance under a 3° path at every runway end with the previous version.
- Grid: `GFX.terrN` cells per side over ±`TER.E` (`E = world + MARGIN`). Cells are about 85 m on Élevé.
- `terrainHeight(x,z)` interpolates on the SAME triangles as the mesh (diagonal (i+1,j)–(i,j+1)), so physics and render match exactly. `terrainGrad` gives the slope.
- `prepareGrids` adds per-vertex `TER.SL` (slope), `TER.FO` (forest density) and `TER.WN` (near water); `sampleGrid` reads them bilinearly.
- `SEA = −2`. Terrain below `SEA` is water.
- Surface helpers:
  - `groundAt(x,z)` = deck / water / terrain height.
  - `surfaceAt(x,z)` → shared `SURF {y, water, lake, deck, slope}`.
  - `deckAt(x,z)` → shared `DK {ap, lx, lz}`. Copy the values before calling it again.

**Rendering a map (`loadMap(id)`; `switchMap(id, then)` adds the loading overlay)**
- `buildTerrain`: tiles of `TILE = 32` cells (one Mesh each, shared Uint16 index, normals from the grid) for frustum culling.
- Terrain material (`terrainMaterial()`): per-pixel Phong with `map = buildColorMap()`. The colour map is one canvas over the whole grid (`GFX.cmap` px), colored per pixel by `terrainColor(palette, h, slope, noise, forest, out, nearWater)`, with farm plots painted on gentle lowland.
- `onBeforeCompile` adds material detail on top of the colour map:
  - per-vertex `aSurf` = rock, snow, sand, forest weights (`terrainSurface`, same rules as `terrainColor`) and `aAO` (cavity: height minus the mean of ±2 cells, 0.68–1.08);
  - `TEX.terDet` (RGBA detail luminance: grass, rock, sand, canopy) at 7 m and 37 m, rock in **triplanar** projection at 19 m and 230 m (domain-warped, with strata); `TEX.terN1` / `TEX.terN2` (slopes) perturb the normal in world space (`TERRAIN_HQ` define, all tiers except Bas). Fine detail fades out between 0.7 and 2.4 km, the 230 m rock layer stays to ~5 km;
  - `TEX.detail` at ~270 m for large-scale variation, and cloud shadows (`TEX.cloudShadow`, offset `CLOUD.shadowOff` drifting with the 400 m wind).
- Detail textures are generated once by `terrainDetailTextures()` (`tileNoise` = tileable value noise; 256 px, 512 on Ultra).
- `buildWater`: per-tile quads at `SEA` on submerged cells, plus a frame of ocean beyond the grid. `MAT.water` / `MAT.lakeWater` (`makeWaterMat`) are rebuilt per map:
  - Waves: `WAVES_GLSL` sums 9 wave trains (70 → 5 m) spread around the wind direction, with whitecaps; on Élevé / Ultra the sea also samples the planar mirror (`WATER.mirror`, §4b).
  - MeshStandard (roughness 0.07, Fresnel sky reflection through the environment map, sun glint) with `onBeforeCompile`: two scrolling normal maps (`TEX.waterN`, 170 m and 43 m, amplitude fading with distance), colour from `WATER.depth` (per-map texture of water depth on the grid, 1 = 25 m; lakes get a bowl profile), shore foam where depth < ~2 m, transparency only right at the shore. `WATER.time` = `simT`.
- `buildLakes`: discs + sand rings at `l.y`.
- `buildFields`: crisp textured field meshes, only on exactly flat ground, one merged mesh per `TEX.fields` texture.
- `buildTrees`: one `InstancedMesh` per species per tile (trunk and crown merged by `vegGeometry`, cached in `VEG.geo`).
  - Species (`treeKind`): `conifer` (stacked cones), `broad` (lumpy crown of icospheres with spherical normals), `palm` (tropical shores), `bush` (desert). Colours `VEG_COLS` + per-tree variation via `setColorAt`.
  - Vertex colours bake the crown shading; `aTrunk = 1` keeps trunks untinted. `vegMaterial` sways crowns in the vertex shader (`VEG.time`, `VEG.wind` from the ground wind).
  - Each tile's cloned geometry gets a hand-set `boundingSphere`, so camera and shadow culling work.
  - Count = `GFX.treeDen` per km² × `MAP.trees`, capped by `GFX.treeMax`, accepted with probability `FO^2.2` (dense forests, few isolated trees). Bas uses fewer cones / crown lumps.
- Vegetation LOD (`VEG.lod`, `updateVegetation`, called by `updateWorld`): each tree tile swaps to a ~10-triangle geometry (`vegFar`) beyond ~900 m + its radius. Dense forest (`FST`, Élevé / Ultra, radius `GFX.forest` 700 / 1100 m): 150 m cells of up to 256 trees, seeded per cell, pooled, 5 new cells per frame, trees grow in at the edge of the circle; none on desert maps. `buildRocks` = instanced boulders on slopes (not on Bas), hidden beyond ~1.7 km.
- Airports: `buildAirport(ap)` (group at `ap.y`, windsock at `ap.y`, a PAPI at each end, tower, hangar). Desert maps use `MAT.clearingSand`. Carriers use `buildCarrier(ap)` (with a meatball).
  - Detail sub-group (registered in `AP_DETAIL`, hidden beyond 3.5 km by `updateAirportLOD`): tyre-rubber decals on both touchdown zones (`MAT.rubber`), approach lights on poles every 30 m over 300 m with a crossbar at 150 m (`MAT.alsLight`), an arched corrugated hangar (`MAT.hangarMetal`), a glazed terminal (one-instance `InstancedMesh` with the city office facade, `instanceColor` set).
- Cities (`CITIES`, `buildCities` → `buildCity(c)`, after the airports so `obstacleCap` sees them):
  - Radii were enlarged (metro ×1.3, city / town ×1.42, village ×1.35, `fill` ×1.12). `c.g` = `{B, st, ca, sa, ang, W, has, garden}` is the street grid used by the traffic, `onRoad` and `carHome`; `c.cranes` / `c.wheel` feed `cityMonuments`.
  - Square blocks of `CITY_KIND[kind].block` m (metro 110, city 96, town 80, village 64) on a grid rotated by `c.angle`, visited from the centre outward. A block gets street ground only if its centre is dry and flat at `c.y`; buildings only if `lotOK` (5 points flat, dry, not `blockedForScenery`).
  - Zoning by distance ratio t: metro towers (t < 0.18, podium + setbacks + `spire`, first block = a 275–295 m landmark), offices (< 0.4), mid-rise (< 0.66: closed blocks around a courtyard, slabs, building sites), houses (12 per block, L wings, garages, wooded centre); city/town/village scale down; villages get a church. 7 % of blocks are parks (green quad + trees). Suburb density = `GFX.city` (0.45 Bas … 1 Élevé/Ultra), villages ×0.45.
  - `obstacleCap(x, z, gy)` caps every building under a 2° approach surface (widening 15 %) out to 6 km from each runway end, and under a lateral slope beside the runways; buildings that would be under 3 m are skipped. Approaches stay at least ~50 m above roofs.
  - Rendering per city: one `InstancedMesh` each for office facades (`MAT.bldgOffice`), other facades (`MAT.bldgFlat`), roof prisms (`GEO.roof`, `MAT.roof`) and park trees, plus one merged mesh for the street blocks (`MAT.cg_<kind>`, one block per texture tile; attribute `aZ` = 1 for gardens; asphalt, lane dashes, zebra crossings and hedges are computed in `streetMat`, its shader-only cars fade out near the camera where the 3D ones take over) and one for parks; hand-set bounding sphere for culling; red obstruction lights (`aidPoints`, `MAT.obst`, small by day) on buildings over 110 m.
  - Night and streets: `facadeMat` lights a share of the windows at night; on Élevé / Ultra windows closer than 420 m show a room behind the glass (`fRoom`, interior mapping). `streetMat` draws shader-only traffic (headlights / tail lights at night), street lamps and wet asphalt. No extra meshes.
  - Facade shader (`facadeMat`): the UVs are rescaled by the instance scale, so one texture tile = one bay × one floor at any building size; top faces get a flat roof colour (tint varies per building).
    - Facade textures (`facadeTex`, 128 px) carry a window mask in alpha (255 = glass, 128 = wall). From Moyen up the material is a MeshStandard with the sky reflection: glass windows smooth and reflective (offices 0.05 roughness / 0.7 metalness), walls matte. Lambert on Bas.
    - Per-window brightness variation (hash of floor/bay and building), darker wall base (fake ambient occlusion over the first 7 m). Per-instance colours tint the facades.
  - Rooftop equipment on flat roofs above 8 m (`L.units`, `MAT.roofUnit`, separate RNG `RU` so the city layout is unchanged).
  - Collisions: `addFootprint` stores oriented boxes in `BLD.map` (64 m cells); `buildingAt(x, y, z, pad)` returns the box hit.
  - `ROADS` (`cityRoads()`): each city links to its nearest airport and nearest city (metro: two cities). Painted on the ground colour map (skipped over water) and drawn with the city names on the M map.
- `buildMapImage`: 720 px map image (relief colors × hillshade + contour lines every 100 m, darker every 500 m) and `PEAKS` (local maxima ≥ 150 m, at least 1.8 km apart).
- Everything goes in `worldGroup`. `disposeWorld` frees the per-map geometry, materials and textures, but keeps `MAT`, `GEO`, `TEX` and `numberMats`.
- Sky and atmosphere (`SKY_GLSL`, `setupAtmosphere`, `setSkyColors`):
  - `skyColor(dir)` is shared by the sky dome and the environment map (`updateEnvMap`): computed scattering (`atmo`, §4b « Third pass ») plus a ~0.6° sun disc (the old `sunDisc` mesh is now an empty `Object3D`). `skyTop` / `skyHz` are averages of the result.
  - `ShaderChunk.fog_*` are replaced: exponential height fog (scale height `ATMO.scale` 1250 m, density `ATMO.density` / `fogFar`) integrated along the view ray, coloured by `atmo()`, plus `smoothstep(fogNear, fogFar)` (near = 0.72 far) to hide the world edge. `vFogOff` = camera → point offset in world space (transposed view rotation).
- Haze color (`MAP.haze`) drives fog, background and sky horizon.
- Clouds (`CLOUD`): one `InstancedMesh` of camera-facing puff quads for all clouds (custom `ShaderMaterial`, fog included). 0.75 × `GFX.clouds` cumulus of 200–660 m, 7–17 puffs each (dome shape, flat grey base, sunlit tops), atlas of 4 puff textures (`cloudPuffTexture`). `clouds[i] = {position, puffs}` are recycled in a square of ±`GFX.fog·1.1` around the plane (`updateClouds`), bases in the band `MAP.clouds` (realistic bases, e.g. Vallée 700–1150 m). `writeClouds` sorts puffs back to front every 8 frames; puffs fade when the camera flies through them.
- The truck only exists on maps with a `road`.

**Aircraft carrier (`CV`, local frame like an airport: +Z = bow)**
- Deck 300 × 64 m at `DECK_Y = 16`. Island on the starboard side (−X), box `CV.ISL`.
- Catapult track from `CV.CAT0` (+10) to `CV.CAT1` (+146). Civil aircraft start at `CV.START` (−132). Wires at `CV.WIRES` (−100, −88, −76, −64).
- Deck texture: 256 × 1024 canvas (top = stern, left = starboard).
- Vallée's carrier was turned from h = π/2 to h = 0: with its stern toward the land, the straight-in approach crossed an 800 m cliff 2.5 km out. Now approach and catapult are both over the sea.
- Touchdown aim point `CV.TDZ` (−82, between the 2nd and 3rd wires): the ICLS glide path (3.5°) and the meatball refer to it. Meatball on a port sponson (+X) at `CV.MB_Z` (−78), see §8 « Landing aids ».

## 4b. Time of day, sky and cinematic rendering
**Settings:** `ENVS = DB.settings.env = {time, sky, fx}` (`envSettings`; default `dore`, `clair`, `true`), changed with `setEnv({...})` and shown in the T window (« Heure », « Ciel », « Effets cinéma »; the wind presets are under « Vent »). URL overrides: `?time=jour|apres|dore|crep|nuit`, `?sky=clair|pluie|orage`, `?fx=0|1`. Visual only: the sky does not change wind or turbulence, and it is not shared online.

**State:** `SKY_TIMES` × `SKY_WX` → `setSkyColors()` → `ENV {night, wet, rain, ex, sunI, hemiI, top, hz, cSun, cAmb, cl}`, sun direction, lights, fog, exposure. Shaders read the shared `ENVU` uniforms (`envSun, envSunCol, envDisc, envP` [x, y disc edges, z night, w wet], `envFog`): r128 clones uniforms by reference for plain objects, so changing them updates every material without recompiling. Stars and moon are part of the sky dome.
- `wetMat()` = runway / apron material (puddles when wet; Lambert on Bas). `RWY_GLOW` / `MAT.rwyGlow` = runway light halos.

**`renderFrame(dt)`** is what `animate` calls instead of `renderer.render`. The realism extension wraps it:
- Bas, or `fx` off: direct render. Moyen: HDR target (MSAA, half-float, depth texture), bloom, anamorphic streak, god rays, motion blur, ACES, vignette, grain. Élevé / Ultra: adds SSAO and the planar water mirror (`MIR`, a second render of the scene).
- Motion blur is camera reprojection from depth; the player's aircraft stays sharp. Off with `prefers-reduced-motion`, which also dims lightning.
- `RAIN` (instanced streaks around the camera, none in the cockpit), `BOLT` (lightning, delayed thunder), wingtip vapour, transonic vapour cone, spray on wet runways and low over water, tyre smoke, landing `SpotLight` at night with the gear down.
- Afterburner: `flameMat` (combat extension) with Mach diamonds.
- `window.SKYWAY_FX = {strike, postOn, _test}`.

**Second pass (volumetrics, sea, aircraft):**
- Clouds and valley fog are ray-marched on Élevé / Ultra (`VOL` → `VTAA` temporal → `MIX` upsample), at a third / half resolution. Coverage `CW` / `cwCov` is shared with the ground cloud shadows and the light shafts. The puff sprites (`CLOUD.mesh`) are hidden while volumetrics are on; Moyen, Bas and fx off still use them. The marcher steps back when it enters a cloud after long empty steps (otherwise horizontal stripes).
- Sea (all but Bas, needs `EXT_color_buffer_float`): `ocean()` sums 2 × 44 JONSWAP waves into two tiling slope textures (520 m, 71 m). It only affects shading: the water mesh stays flat. `waterSSR` / `acScreen` reflect the previous frame (`R.prev`, colour + linear depth); hits at or below sea level are rejected.
- Fog colour is `atmo(view direction)`, the same function as the sky, so far peaks fade into the sky behind them.
- Aircraft materials go through `acMat` (rim light, own soft shadow map `acSh` drawn by `planeShadow()` on layer 5, AO, canopy reflections). `skinTex` returns `{map, nrm, orm}`.
- Jet cockpit (`jetPanel`, `drawJetCockpit`): three live screens and a collimated HUD on layer 6, drawn after the clouds (`hudLayer`) so that only its strokes feed the bloom.
- Particles: `burnerTick` (afterburner flames, engine smoke), `puff` / `trail` (missiles, flares) all use the `FXG` pools; `cones` = nested vapour cones (Mach 0.72–1.03 or high g).
- Motion blur lengthens with `rush` (speed × low height or afterburner).
- Cost of this pass (RTX 4060, Ultra, 2560×1440, golden hour, before → after): skyline 12.3 → 13.8 ms, runway 11.9 → 13.3, ocean 11.7 → 17.6, forest 15.0 → 16.7. Élevé: 9.3–13.8 ms. Not measured on a phone.

**Third pass (atmosphere, transparency order, grading):**
- `bakeSky()` (CPU, ~20 ms, called by `setSkyColors`) computes Rayleigh + Mie + ozone scattering into `ENVU.skyLut` (32 × 64 half-float). GLSL `atmo(dir)` reads it and is shared by the sky, the fog, the clouds and the environment map. Its luminance is matched to the palette of each time of day and part of the map haze tint is kept (`keep`: 0.42, 0.85 at night). `ENV.hz` / `ENV.top` come from it. Fog extinction is slightly stronger in blue, except in rain.
- `ENVU.envFog.value` = `{x: density, y: lightning flash}`. It must stay an object: a number uniform is copied when a material is created and goes stale (it used to keep the clear-sky fog in rain).
- **Layer 7 (`frontSort`, `front`)**: transparent objects write no depth, so the volumetric clouds used to be painted over them. When volumetrics are on, those with no cloud in front go to layer 7, drawn after the clouds into `R.tr` (shares the scene depth texture) and composited premultiplied. Add new transparent effects directly to `scene` so they are sorted. `FxPool` particles fade themselves behind clouds (`cloudT`).
- Cloud marcher: the first offset covers a full large step (otherwise thin clouds are cut into slices); `VTAA` reprojects at the distance of the cloud layer.
- `FxPool`: particles sorted back to front, faded where they meet the scene (`acPrev` depth), only live ones uploaded. Simulation stays on the CPU (0.18 ms for 3000).
- `movers()`: per-object motion blur for the 6 nearest aircraft, missiles or the truck (screen circle + own displacement).
- `EXPO` (1×1 target): automatic exposure, ×0.8 to ×1.25 around the reference of each time of day in `GRADE`, which also holds the shadow / highlight tints.
- `SKIN_K`: liveries of player aircraft over 18 m painted at 1.5× on Élevé / Ultra (first build ~0.46 s instead of ~0.21 s).
- Cost (RTX 4060, Ultra, 1280×720, median, GPU sync included): in flight 9.2 → 9.9 ms, on the runway 7.5 → 8.0 ms. Not measured on a phone.

**Cost of the first pass** (RTX 4060, Ultra, 2560×1440, before → after, GPU sync included): skyline 9.5 → 12.5 ms, runway 10.3 → 12.7 ms, ocean 6.9 → 12.3 ms; draw calls 388 → 507, 493 → 512, 275 → 422. Not measured on a phone.

## 5. Flight model (`updatePlane(dt)`, vector aerodynamics)
**Ground**
- `S.roll` = signed ground speed along the heading (−6 … 200; reverse allows backing up).
- Airspeed = roll + headwind.
- Static friction 1.2, rolling friction 1.2, brakes 14 m/s².
- Weathervaning: crosswind turns the nose into the wind.
- Liftoff: pitch-up input AND airspeed ≥ `AC.vr` AND reverse off.
- On the ground the plane follows `surfaceAt` (`plane.y = surface + GEAR`, `S.groundY`). Airports can be elevated (`ap.y`).
- If the surface drops by more than 2.5 m (bow of the carrier, cliff edge), the plane becomes airborne with its ground speed (`onTakeoff(ship)`). Otherwise water ⇒ crash, and slope > 0.35 ⇒ crash.

**Carrier (`carrierGround`, `hookDown`, `onCatMark`)**
- Catapult: on the mark (|lz − CAT0| < 14, |lx| < 8, stopped) with throttle ≥ 90 %, the plane is held back for 1.5 s (`S.catHold`).
- Then `S.cat` applies `(vt² − v²)/(2·remaining)` up to vt = 1.25·Vr at CAT1. Leaving the bow pitches the nose up 0.1 rad.
- Hook: jets only, down whenever the gear is down. Crossing a wire toward the bow at > 12 m/s sets `S.trap = {stop: lz + 75, wire}`.
  - Deceleration is `max(5, v²/(2·remaining))`, and the thrust is ignored.
  - Touching down past the last wire with the hook down shows "Bolter".
- Civil aircraft land on the deck with brakes only. They start at the stern, and jets start on the catapult.

**Air** (3-DOF point mass + kinematic attitude)
- State: `S.va` = air-relative velocity vector (world). `S.speed = |va|`. `S.vy` is kept for compatibility (= va.y − forward.y·speed).
- Density ratio `σ = e^(−alt/8500)` (`airDensityRatio`). Normalised dynamic pressure `qr = σ·(V/AC.stall)²` (1 = q at stall, sea level).
- Wing α = angle of va in the body frame + `WING_INC` (4°). `liftCoef(α)` = CL/CLmax: linear up to `ALPHA_STALL` (16°), −25 % break, fades to 0 by ~50°.
- Lift accel = `9.8·qr·cl`, clamped to `AC.gMax` (−gMax/2 when negative), along up ⟂ va.
- Drag = `dragK·σ·V²` (parasitic, equals the old model at sea level) + `K_IND·|lift·cl|` (induced) + flat plate `CD_PLATE·sin²(nose vs airflow)`.
- Side force `SIDE_K` kills sideslip. Thrust is ×σ, so the true-airspeed top speed ≈ `vmaxOf` at any altitude.
- Coordinated turn: each step the nose is yawed about world-up by the heading change of va (centripetal force = banked lift). Turn rate = g·tanφ/V; `AC.turn` no longer exists.
- Weathercock: yaw toward va (sideslip). When stalled (hysteresis 16° / 12°) the nose drops toward α = 10°.
- Auto-stab pitch targets flight-path angle γ = 0 (not pitch 0), so "hands off" = level flight at any speed.
- α limiter: pitch input fades out near the stall when `qr > 1`. Hard pulls at speed don't stall; low-speed stalls still happen.
- Gust effect: `va −= ΔW` (ground speed is conserved). Position += `va + wind + (0, wAir, 0)`.
- Stall warning: `S.stallWarn` (α > 13° or qr < 1.05). `S.vsEff = stall/√σ` (true-airspeed stall speed at altitude) drives the HUD margin.
- Calibration (checked with a Node harness that runs the real `updatePlane`): cruise trims to vs ≈ 0, top speeds match `vmaxOf`, 45° turns match g·tanφ/V.

**Controls**
- Spring-centered control surfaces `S.ctl.{p,r,y}`: they ramp at `AC.ctlRate` while a key is held and return ×1.6 faster when released.
- Auto-stabilization levels bank, and pitch when |bank| < 90° and above stall, scaled by `AC.stab·(1 − |ctl|)`.
- Tilt input (mobile): `TILT.p/r` (analog −1…1) replace the pitch/roll keys when `TILT.on` and no key is held.
- Gamepad: `PAD.p/r/y` (analog) replace pitch/roll/yaw when no key is held. `PAD.thr` (RT − LT) moves the throttle at 0.6/s.
- Throttle is a sticky lever (does NOT spring back).

**Turbulence:** filtered noise (`turbV/R/P`, sqrt(dt) scaling) plus mountain waves in `updateAirMass()`. Wave = `0.6·(wind · terrain gradient over ±120 m)`, clamped to ±0.45·wind and fading out by 700 m AGL. Roughness grows with slope.

**Wind (`windAt(agl, t)`)**
- Profile ×0.8 at the ground up to ×1.6 at 400 m.
- Gusts via `smoothNoise`; direction wobble ±15°·gust.
- Pause-safe because it uses `simT`.

**Crash conditions**
- Touchdown with gear < 98 % down.
- Descent < −7 m/s.
- Lateral drift > 6 m/s.
- Bad attitude.
- Terrain collision: touchdown on slope > 0.2, or more than 2.5 m below the surface (also the carrier hull). Island hit (`carrierHit`). Touchdown or rolling into water / a lake.
- Speed > `vne + 18`.
- Building hit (`buildingAt` with a pad of a quarter span, max 5 m): « Collision avec un bâtiment ». `S.obstWarn` checks the velocity vector 1–5 s ahead (pad 12 m) → « OBSTACLE · REMONTEZ » alert with the terrain beep.

**Landing grade:** uses `|vs| + 0.35·|lateral|`. Under 1 = Parfait, under 2.5 = Bon, under 4.5 = Ferme, otherwise Dur.

**Fuel and engine**
- Fuel (%) burns `fuelBase + fuelThr·throttle` per second.
- Refuels at 10 %/s when stopped on any runway or carrier deck (`airportAt` covers the deck).
- RPM is display only.

**Gear (`G`):** 3 s transit, retractable types only, not on the ground. Gear-up horn and "VITESSE TRAIN" warning above `vle`.

**Reverse (`X`):** ground only, aircraft with `reverse > 0`. Thrust becomes `−throttle·thrust·reverse`.

**Flaps (`Y` cycles, PageDown / PageUp one notch):** `S.flapTarget` ∈ {0, 0.5, 1} (rentrés / décollage / atterrissage). `S.flapPos` follows over 4 s (`setFlaps`). Full flaps:
- incidence +`FLAP_ALPHA` (3°): the wing stalls 3° earlier in body angle;
- CL ×(1 + `FLAP_CL`) (0.25), so the stall speed drops by about 11% (`S.vsEff` includes it);
- parasitic drag ×(1 + `FLAP_DRAG`·fl) (0.7, added to the gear term in `dragK`);
- lift-off speed ×(1 − 0.08·fl).

Above `vfeOf(AC)` (= `AC.vfe` or 1.75·stall) the HUD shows « VITESSE VOLETS ». HUD chip `#cFlap`. Visual: the flap pieces of `buildWing` sit on `hinge(…, 'flap')` pivots (`P.flaps`), rotated −`FLAP_MAX`·flapPos (38°).

## 5b. Water operations, aerobatics, moving parts
**Seaplanes** (`AC.water` = plane-centre height above the waterline; `S.water` = afloat, always with `S.onGround`)
- `placeHome(id)` (used by `resetFlight`, `setAircraft`, `loadMap`) starts them on `waterSpot(ap)`: the nearest straight stretch with 1 km of water and a clear climb-out, cached per map in `HYDRO`; `buildHydro` adds buoys and a pontoon (refuel within 220 m, `nearHydro`). No spot on Hautes-Alpes and Canyons: runway start. `DB.settings.waterStart === false` = always runway. Missions, contracts and lessons use `placeAtAirport`.
- `waterDrag` / `planing` (hump, then planing), `floatPose` (bobbing). Alighting: gear up or « Capotage », descent above −5.5 m/s, otherwise a crash. Shore: exits only with the gear down and slope < 0.35, otherwise the plane stops (> 9 m/s = crash). Entering water from land only below 14 m/s.
- Spray and wake: `vapourTick` and the realism `onTouchdown` (`S.water`).

**Aerobatics** (`MANEUVERS`, `maneuver(id)`, `mvStep`, `mvEnd`, state `S.mv`): keys 1 cobra, 2 kulbit (`AC.tv` only), 3 roll, 7 loop, 9 Immelmann; `canStunt(a)` = `a.roll >= 2.1`; `mvWhy` gives the reason when refused (speed relative to `S.vsEff`, height). `free` manoeuvres (cobra, kulbit) let the attitude leave the airflow; the others pull the stick and let the aerodynamics work. Moving the stick after releasing it, or lowering the gear, cancels. During a free manoeuvre `chaseCam` looks along the velocity and does not roll. Touch: « Voltige » control → `#mvBox`.

**Moving parts** (combat `animatePlaneParts` wrapper; tags listed in `instancePlane`): `canopy` (opens when stopped at idle, `S.canopy`), `noz` (nozzle area with throttle / afterburner, vectoring when `tv`; flames are children), `canard`, `abrk` (`S.abrk`), `bay` (F-35 doors, `CB.bayT`), `gat` (A-10 barrels). Not sent online and not animated on remote planes.

**`buildJet` shape parameters** (`look`, all optional; without them the original jets are unchanged): `fus` (sections), `ex`, `wp` (root LE/TE, tip LE/TE as fractions of `len`), `strake`, `chin`, `tun` (two under-wing tunnels), `intk` (side intakes; `cone`), `tw` (twin nozzles), `nozR`, `pods` + `podX/Y/Z/R`, `fin`, `stab`, `tailless`, `canards`, `tipMis`, `bay`, `gat`, `spons`, `sting`, `ventral`, `dorsal` (airbrake), `probe`, `cl` / `cz` (canopy).

## 5c. Ground vehicles and street life
**Vehicles** are `AIRCRAFT` entries with `car: true` (`lynx, vipere, dune, mulet, bison, bisonm`), so selection, camera, replay, online and missions reuse the aircraft code. Test `AC.car` before adding anything that only makes sense in flight.
- Fields: `power` (kW-like cap, accel ≤ power / v), `thrust` (max accel), `cd`, `vmax`, `grip` (road), `off` (share of grip off-road), `wade` (ford depth, m), `gears`, `cyl`. `bisonm` also has `mil` (gun, missiles, flares); its turret and weapons aim with the camera (`aimDir`). Cars are excluded from the combat campaign list.
- `carStep(dt)` replaces `updatePlane` (planar slip model, handbrake, slope, automatic gearbox, wheel heights from `carGroundY`, jumps). `S.onGround` stays true and `S.roll` is the forward speed. `carEnd()` then `crash()` on a building hit above 24 m/s, deep water, or a fall.
- `carHome(id)`: start in the nearest city street, or on the runway when `DB.settings.carCity === false`.
- Models: `CAR_SPECS` (lengths, deck line, glass house) → `carParts(sp, hi)`. `hi` = player model (`buildCar`), low = traffic. The body top under the glass is the `cover` part (group `pilot`, hidden in camera 1), otherwise it would close the cabin. Cabin in group `ck`, dashboard canvas `CCK` / `drawCarDash`.
- Keys: Z / S / arrows, Space handbrake, G horn. `body.car` switches HUD, help and touch controls (`gas, brk2, hand, horn`).
**Street life (`CL`, `updateLife(dt)`, budgets per tier in `CL.n` = cars, pedestrians, parked, lamps)**: instanced agents around the camera only, inside the nearest city. Traffic follows lanes, keeps its distance, stops at lights and turns; parked cars and traffic collide with the player. `lifeReset()` runs at the end of `buildCities`. Not shared online, and `DST` does not affect it.
- `BufferGeometryUtils.mergeBufferGeometries` uses `this`: always call it as a method, never through an extracted reference.
- The lens ghosts of the composite pass are off in cars (`gh` = 0): shop windows and headlights near the camera made coloured blobs.
- Cost (RTX 4060, Ultra, 1280×720, GPU sync included, Métropole): about 12.6 ms driving in the city; runway about 9.7 → 13.4 ms compared with before the larger cities. Not measured on a phone.

## 6. Aircraft (`AIRCRAFT`, selected with `T`)

| id | role | stall / vr (m/s) | thrust | drag | gear | reverse | notes |
|---|---|---|---|---|---|---|---|
| alouette | trainer, high wing | 22 / 26 | 5.2 | .0016 | fixed | 0 | very stable |
| sirocco | touring, low wing | 28 / 32 | 7 | .0011 | retract | .35 | default |
| faucon | aerobatic | 32 / 38 | 11.5 | .00095 | retract | 0 | roll 3.4 |
| atlas | twin-engine cargo, T-tail | 34 / 40 | 6.8 | .0007 | retract | .6 | sluggish, stable |
| mistral | twin-jet airliner, 70 pax | 46 / 56 | 13 | .00038 | retract | .55 | `vfe` 88, very stable |
| condor* | twin-prop bomber | 36 / 44 | 8 | .0006 | retract | .3 | 16 bombs, no missiles, not a jet |
| epervier* | delta + canards jet | 50 / 60 | 26 | .00045 | retract | 0 | AB ×1.45 |
| harfang* | twin-tail multirole jet | 55 / 66 | 25 | .00042 | retract | 0 | 6 missiles |
| titan* | armored attack jet | 40 / 48 | 14 | .0005 | retract | 0 | armor ×2.2 |
| pelican | floatplane, high wing | 23 / 27 | 6.6 | .0016 | retract | .3 | `water: 1.12`, `look.float` |
| cormoran | twin flying boat | 32 / 38 | 8.2 | .0008 | retract | .55 | `water: 0.92`, `look.hull`, 8 pax |
| alcyon* | twin patrol flying boat | 31 / 37 | 7.6 | .0008 | retract | .3 | `look.hull` + `parasol`, 8 bombs |
| f16* / f35* / f5* | fighters | 50–53 / 60–64 | 27 / 28 / 21 | ~.00043 | retract | 0 | F-16 and F-5 wingtip missiles, F-35 internal bays |
| a10* | attack | 39 / 47 | 13.5 | .00055 | retract | 0 | `ab: 1`, rotating cannon (`P.gat`), armor 2.6 |
| mirage* | delta, no tailplane | 51 / 61 | 26 | .00041 | retract | 0 | `look.tailless`: ailerons act as elevons |
| mig35* / su37* | thrust vectoring | 50–51 / 60–61 | 29 / 30 | ~.00043 | retract | 0 | `tv: true` (cobra, kulbit), `abrk` airbrake |

\* defined in the combat extension. The Condor is not `jet` (no afterburner, no hook): it is built by `buildCivil` (twin, `look.mil` livery) but carries `mil`, `ab: 1`, `baseThrust`, `baseFuelThr`.
- Payload `cap: {pax, kg}` (transport contracts): alouette 1 / 120, sirocco 3 / 350, faucon 0, atlas 8 / 4500, mistral 70 / 2500; military types none.
- `look` flags for `buildCivil` twins: `fan` (turbofans under a low wing instead of propellers, main gear at 1.65 r), `pax` (row of cabin windows, doors, « SKYWAY » title, registration below the windows), `mil` (roundel, no cabin windows).
- Military entries also carry: `jet: true`, `ab`, `baseThrust`, `baseFuelThr`, and `mil: {guns, missiles, flares, armor, gunDmg, bombs}` (bombs: Épervier 2, Harfang 4, Titan 10, Condor 16).
- Each type also defines: `pitch, roll, yaw, gMax, stab, ctlRate, vne, vle, gearDrag, xwind, rpmMax, snd`, plus `look` (geometry and livery colors).
- `vmaxOf(a) = sqrt(thrust / (drag·(1 + (retract ? 0 : gearDrag))))`.

**Airliner and flight deck:** `look.liner` (Mistral) is built by `buildLiner` (span 26.4 m, wing kink `W.brk`, winglets, fans, `elev2`). `flightDeck(...)` is shared by the Mistral and all twins: windows cut in the nose, five live screens on one canvas (`LCK`, `drawLinerDeck`, 15 Hz), throttles `tq`, yokes `yoke`, in group `ck`, visible only in camera 1.

**3D models (`buildCivil` in the main script, `buildJet` in the combat extension)**
- Built procedurally from `look`; overall dimensions match the old box models (wheel bottoms at −`GEAR`, same gear pivots, same camera offsets).
- Fuselage, canopies, nacelles, intakes and wheel pants: `loftGeo(sections, seg, ex, a0, a1, caps)`. Super-elliptic sections `[z, halfWidth, halfHeight, yCenter]`, smoothed by `smoothSec` (Catmull-Rom). UV: u = angle (0 belly, 0.25 left side, 0.5 top, 0.75 right side), v = z.
- Wings, tails, pylons and prop blades: `foilGeo(stations, f0, f1)`, a lofted NACA 00xx profile with camber. UV v = 0 lower TE → 0.5 LE → 1 upper TE. A chord slice `f0..f1` makes the control surfaces (real gaps).
- `buildWing(root, K, W, mat)`: main box (chord 0 … `fh`), fixed flaps and tip trailing edges, ailerons on hinges.
- `hinge(parent, a, b, axis, part)` puts a pivot on the hinge line a→b, so `rotation.x` (ailerons, elevator) or `rotation.y` (rudders) turns about the real hinge.
- Details:
  - Interior (panel, seats, pilot), canopy frames, twisted blades with yellow tips, spinner, blur disc.
  - Oleo struts, torque links, tyres (torus), doors or wheel pants, pitot, antennas, exhausts.
  - Jets: intakes with dark ducts, petal nozzles with turbine face, detailed missiles (`MIS_GEO`, vertex colours, also used for fired missiles).
- Liveries are painted per type on canvas by `paintCivilBody/Wing/Tail` and `paintJetBody/Wing/Tail`:
  - `skinTex` returns a colour map and a bump map; `seam()` draws panel lines and rivets.
  - Placement helpers: `bodyFrame().side(ctx, ±1, z, height, fn)` draws in metres, upright on either side of the fuselage. Wing and fin markings use the transforms documented in the code.
  - Content: registrations (`REGS`), cheat lines, cockpit windows, soot, roundels, serials (`SERIAL`), camouflage (`camo`, seeded by `mulberry32`, so it is deterministic).
- Static parts are collected by `kit()` and merged per material (`BufferGeometryUtils.mergeBufferGeometries`). This gives about 30–40 meshes per aircraft, most of them in the gear legs and moving parts.
- Cockpit view (camera 1) shows the real interior:
  - `bodyGeo` builds single-engine and jet fuselages in three lofts, the middle one open on top under the canopy (`loftGeo` `caps: 'start'|'end'`, `vz` keeps the livery v continuous), plus a dark firewall disc facing the pilot.
  - `cockpitShell` adds inward-facing cockpit walls, a bulkhead behind the seats, a floor above the wing root, and a roof behind the twin's windscreen.
  - The pilot is in a `pilotKit` group (`P.pilot`), hidden in camera 1.
  - The model sets `userData.eye`, which `applyAircraftCamera` copies into `cockpitPos`. In camera 1, `camera.near` = 0.08 (otherwise 0.5).
  - Canopy frames are double-sided, so they are visible from inside.
  - Why: the fuselage is single-sided, so from inside it is see-through. Any new cockpit geometry needs inward-facing faces or `DoubleSide`.
  - Over-nose view (needed to see the runway and PAPI on a 3° approach): the eye sits high in the canopy and the cowling slopes down in front of the windscreen.
    - Low wing: canopy `hp` = 0.92 r, eye at the canopy top − 0.13.
    - High wing: the eye stays just under the wing, so the nose sections drop further (`hw` factor in the section list).
    - Jets: `hp` = 0.8 r, eye at the canopy top − 0.14.
    - Seat and pilot are raised by `dy` to match the eye. The Faucon (single seat, eye on the centreline) has no centre canopy bar.
    - Measured by raycasting from the eye against the opaque parts: about 8° (Alouette, Faucon), 9° (Sirocco), 9–10° (jets), more than 25° (Atlas glazed nose). Re-check if you change the nose sections, `hp` or the panel height.
- Lights: coloured lenses (`lens`, vertex colours) plus additive `Points` halos (`glowPts`). Nav lights are always on; `beacon` and `strobe` blink in `animatePlaneParts`.
- Templates: `PLANE_TPL` (Map keyed by the `look` object) caches one built model per type. `createPlane` / `createJet` return `instancePlane(tpl)`, a `clone()` sharing geometry and materials, with `userData.parts` rebuilt from the `userData.part` tags (`prop, blades, disc, gear, ail, flap, elev, rud, rud2, beacon, strobe, flame, pylon, pilot`). **Never dispose a plane's geometry or materials**: they are shared with the template and with enemies of the same type.
- Materials: `airMats()` (shared: chrome, tyres, interior, lenses, glow), `paintMat` (livery), `trimMat(colour)` (generic panel skin tinted).
  - All are `MeshStandardMaterial`s created through `envMat`, which registers them in `ENV_MATS`. Liveries use `TEX.grime` as roughness map (wear variation).
  - `updateEnvMap()` (called by `loadMap`) renders the map's sky, haze, ground and sun into a PMREM environment and assigns it to every registered material: reflections on paint, canopies and metal.

## 7. Controls (keyboard, AZERTY + QWERTY)
- **Key normalization:** `keyId(e)` maps `Digit*` and `Numpad*` codes to digits, everything else to `e.key.toLowerCase()`.
- **Throttle:** Z/W up, S down.
- **Pitch:** 5/↓ climb, 8/↑ dive. **Roll:** 4/←, 6/→. **Rudder:** A/Q left, E/D right.
- **Ground:** Space brakes, G gear, X reverse.
- **Aerobatics:** 1 cobra, 2 kulbit, 3 roll, 7 loop, 9 Immelmann (§5b).
- **Flaps:** Y cycles 0 → décollage → atterrissage; PageDown / PageUp extend / retract one notch.
- **Windows:** M/P map & flight plan, L records, T aircraft & weather.
- **Camera look (GTA-style):** drag on the 3D view (left/right button or one finger) to orbit, wheel to zoom, double-click to recentre; it auto-recentres 1.5 s after release. Hold O or the middle mouse button for the rear view. Applies to Poursuite, Cockpit (head look) and Latérale; Cinéma ignores it. State: `LOOK` (`lookState`, `updateLook`, `initMouseLook`).
- **View, sound, misc:** C camera (Poursuite/Cockpit/Latérale/Cinéma), K record trajet, N sound, I invert pitch, H help, R restart, Esc pause / close modal.
- **Radio:** 0 opens the tower panel (§9e). **Voice (online):** hold ² (AZERTY) / ` (QWERTY), `e.code === 'Backquote'`, to talk (§9b); on touch the « Parler » control sets `keys.ptt`.
- **Missions:** J opens the Missions hub (school, transport, combat tabs; the top-bar button is « Missions »).
- **Combat** (missions, and free flight in a military aircraft): F gun (hold), V missile, Space or Enter in the air = bomb (edge-triggered in `combatUpdate`, so the gamepad A button works too), B flares, Tab next target, Shift + full throttle afterburner.
- **Online:** U opens the online window (also a « En ligne » button in the top bar, which shows the number of connected pilots).
- **Gamepad** (`pollGamepad()` each frame, standard mapping, first connected pad):
  - Left stick: roll / pitch (pull back = climb, `I` still inverts). Right stick X: rudder. RT / LT: throttle up / down. RT fully pressed at full throttle: afterburner.
  - Held buttons set `keys` (`PAD_HOLD`): A brakes, RB gun, R3 rear view.
  - Tapped buttons dispatch synthetic keydown/keyup (`PAD_TAP`, `padKey`), so both listeners react: B gear, X missile, Y camera, LB flares, Select map, Start pause/Esc, D-pad ← reverse, → next target. D-pad ↑ ↓ change the radar range.
  - Only Select and Start work while a modal or a replay is open.
- **Stick tuning** (T window, « Manette & inclinaison »; `CTL` = `DB.settings.ctl`, sanitised by `ctlSettings` with `CTL_DEF` / `CTL_LIM`):
  - `stickCurve(v, sens)`: dead zone `CTL.dead` (0–30 %, default 12 %, full at 0.95) → expo `(1 − e)·x + e·x³` (`CTL.expo`, default 0 = linear) → × per-axis sensitivity `CTL.p / r / y` (30–200 %), clamped to ±1. Defaults reproduce the old linear response.
  - Tilt: `CTL.tilt` (50–200 %) divides the full-deflection angles (28° roll, 22° pitch).
  - `PAD.raw` = raw [pitch, roll, yaw] axes; while the T window is open, `pollGamepad` redraws `#ctlCurve` (`drawCtlCurve`: curves per axis, dead-zone band, live stick dots). « Par défaut » restores `CTL_DEF`.

## 8. Main engine: key state and functions
**State objects**
- `S`: global flight state, including `throttle, speed, roll, vy, heading, onGround, crashed, paused, fuel, ctl, gearPos/Target, reverse, wAir, vel, prevVel, flight, home, ab, groundY, cat, catHold, trap`.
- `MAP`: loaded map (copy of `MAPS[id]` + `id`). `TER`: height grid.
- `AC`: current aircraft. `plane`: current mesh. `mission`, `plan`, `NAV`: navigation trip.

**World and aircraft builders**
- `init`, `buildTextures`, `canvasTex`, `texRep`, `makeAsphalt`, `makeLivery`.
- `loadMap`, `switchMap`, `genHeights`, `prepareGrids`, `buildTerrain`, `buildColorMap`, `buildWater`, `buildLakes`, `buildFields`, `buildTrees`, `buildMapImage`, `disposeWorld`.
- `createSky`, `createClouds`/`scatterClouds`, `createRoad`, `buildAirport`, `buildWindsock`, `buildCarrier`, `hiTex` (textures drawn at `GFX.tex`× resolution).
- `createPlane(ac)` returns a Group with `userData.parts = {props, blades, discs, gear, ail[{piv, side}], elev, rud, beacon, strobes}` (+ `flames, pylons, rud2` for jets). See §6, 3D models.
- Aircraft kit: `kit`, `hinge`, `rod`, `loftGeo`, `foilGeo`, `smoothSec`, `secAt`, `buildWing`, `bladeGeo`, `spinnerGeo`, `gearLeg`, `lens`, `glowPts`, `skinTex`, `seam`, `mText`, `roundel`, `bodyFrame`, `envMat`, `updateEnvMap`, `airMats`, `trimMat`, `instancePlane`.
- `createTruck`, `applyAircraftCamera`, `animatePlaneParts`.

**Flight and flight lifecycle**
- `updatePlane`, `updateAirMass`, `windAt`, `terrainHeight`, `groundAt`, `surfaceAt`, `deckAt`, `carrierHit`, `carrierGround`.
- `placeAtAirport(id)`, `resetFlight`, `setAircraft(id)` (only on the ground or after a crash).
- `toggleGear`, `toggleReverse`, `onTakeoff`, `onTouchdown`, `finishLanding`, `crash`.

**Navigation and HUD**
- `computeAttitude`, `computeNav` (BRG, DIST, ETA, DTK, XTK, ILS, remaining distance). The target airport object is `NAV.target.ap`. In free flight the target is `NAV.lock` (set by lessons) or the nearest airport.
- `drawHorizon`, `drawStick`, `drawRadar(t)` (heading-up, 5 ranges up to 8 km). `drawRadarTerrain` draws a 64² image sampled every frame: red = above the plane, orange = within 150 m below, blue = water.
- `drawMap`: `MAPIMG` relief, darkened area outside `WORLD`, peaks, carrier ⚓, zoom/pan, click to add a waypoint.
- `fillAirportSelects` rebuilds the plan selects and the map picker (`#mapPick`).
- `updateHUD` runs at ~15 Hz; alerts are deduplicated with `lastAlerts`.

**Landing aids**
- **ILS** (`ILS`, `updateILS(ap)`, called by `computeNav` for the target airport: mission destination, or nearest airport in free flight).
  - Runway end: the side the plane is on when more than 1 km beyond an end, otherwise the current heading; it is then kept while the plane stays near the runway. `ILS.e` = threshold side (−1 ⇒ landing toward local +Z).
  - Aim point `PAPI_IN` (150 m) after the threshold, 3°. Carriers: always toward the bow, aim point `CV.TDZ`, 3.5° (« ICLS PA1 »).
  - `ILS.loc` / `ILS.gs` (radians): > 0 = right of the centreline / above the path. The localizer antenna is 300 m beyond the far end. Full scale (2 dots) `LOC_FS` 2.5° / `GS_FS` 0.7°.
  - Valid (`ILS.on`) when airborne, before the aim point, within 18 km and within ±35° of the centreline.
  - `NAV.gpAlt` = the path altitude within 6 km. Nav bar: `#nGpL` shows « ILS 36 · 3° », `#nGp` the path altitude and deviation.
  - `drawHorizon` draws magenta diamonds: localizer at the bottom, glideslope on the right, hollow when off scale, plus the ident.
- **Visual aids** (`AIDS`, emptied by `loadMap`): `updateLandingAids()` runs every frame after `updateCamera` and works from the **camera** position (what the player sees).
  - Each aid is visible only from the approach side, within 15 km and about ±30°.
  - Points use `MAT.aidPts` / `MAT.aidBall` (`PointsMaterial`, `sizeAttenuation: false`, 8 / 13 px, normal blending so red stays red on bright ground). Housings use `GEO.aidBox`.
  - **PAPI:** 4 lights left of each aim point (16–43 m from the edge), set to 3.5 / 3.17 / 2.83 / 2.5° from the runway outward. On the 3° path: 2 red (inner) and 2 white.
  - **Meatball:** green datum bars plus an amber ball, ×2 real size so it is readable at about 1 km. The ball moves ±4 m for ±0.75° from the 3.5° path and turns red more than 0.5° low.

**UI**
- `openModal`, `closeAllModals` (pauses the sim and blurs the focused element), `showDialog(title, html, [[label, fn, primary]], cls)`, `toast(msg, type)`.
- Aircraft picker (T): `AC_GROUPS` / `acGroup(a)` collapsible sections, state in `DB.settings.acOpen` (default: the group of the current aircraft); `acFilter` hides cards without re-rendering (accent-insensitive search on `data-find`). A new type must fall in the right group in `acGroup`.
- `renderPlan`, `startMission`, `renderAircraft`, `renderWeather`, `renderRecords`.

**Main loop:** `animate()` → fixed-step physics → animatePlaneParts → truck / clouds / windsocks / particles → attitude and nav → camera → world → HUD → canvases → sound → `renderFrame` (§4b).
- Fixed step: an accumulator runs `physicsStep(1/120)` (simT + updatePlane), max 12 steps per frame. When `RP.active`, `replayUpdate` runs instead. `recordTick` runs after the physics steps.
- Rendering interpolates the plane pose between the last two physics steps and restores the true pose right after `render`. Interpolation is skipped if the plane moved > 30 m (teleport).

**Graphics quality / GPU adaptation** (block right after `DB`, before the state objects)
- `GPU` (IIFE at load): probes a WebGL context with `powerPreference: 'high-performance'` and reads `WEBGL_debug_renderer_info`. A second context with `failIfMajorPerformanceCaveat` detects software rendering. It then calls `classifyGPU(name, {mobile, software})` → `low | medium | high | ultra`, and drops one tier if `deviceMemory ≤ 2` or there are ≤ 2 cores.
- Rough tier mapping:
  - SwiftShader / llvmpipe / old Intel HD / Mali-G5x / Adreno ≤ 5xx → low.
  - Intel UHD/Iris, Radeon integrated, recent mobile → medium.
  - GeForce / Radeon RX / Apple M → high.
  - RTX x060+ / RX x700+ / M Max → ultra.
- `GFX_TIERS[tier]` = `{pr, prMin, aa, shadows, shadowSize, soft, box, aniso, fog, terrN, cmap, tex, treeDen, treeMax, fields, clouds, puffs, city}`.
  - Fog far = `GFX.fog` (2800–7600 m), camera far = fog + 1500.
  - `terrN` = terrain grid resolution (160–480). `cmap` = ground color texture (1024/2048).
  - The physics uses the same grid, so terrain detail depends on the tier. `GFX` is the resolved tier, available as a global (the combat extension reads `GFX.puffs`).
- Choice: `DB.settings.gfx` (`'auto'` or a tier id). The `?gfx=` URL parameter overrides it, which still works when localStorage is blocked. `setGfx(id)` confirms with the user, then reloads the page, because scene counts and MSAA are fixed at init.
- Renderer: `antialias: GFX.aa`, `powerPreference: 'high-performance'` (selects the discrete GPU on dual-GPU laptops). sRGB output + ACES (§3). Lights: `hemiLight` 0.62, `sunLight` 2.35. Shadows are off on low; PCF on medium, PCFSoft above. Anisotropy is capped by `GFX.aniso`.
- Adaptive shadow box (`updateWorld`): ±(`GFX.box` + 0.8 × AGL), up to 7 × `GFX.box`, rounded to 10 m; `normalBias` grows with it. Near the ground shadows stay sharp; higher up buildings, trees and hills keep casting shadows.
- Dynamic resolution (`DYN`, `updateDynRes(raw dt)`, toggle `DB.settings.dynRes`):
  - It measures fps over 1.5 s windows.
  - Below 48 fps it lowers the pixel ratio, down to `GFX.prMin`.
  - Above 58 fps it raises it back toward `min(devicePixelRatio, GFX.pr)`, with an 8 s hold after any drop.
  - It warns once (toast) if the game stays under 25 fps at the floor.
- `webglcontextlost` is `preventDefault`ed; `webglcontextrestored` reloads the page.
- UI: the "Graphismes" block in the T window (`renderGfx`) shows tier buttons, the dynamic-resolution toggle, and the GPU, shadows, MSAA, resolution and fps.

**Sound (`Snd`, `EngineVoice`; all synthesized, `AUD = DB.settings.audio`)**
- `Snd.init()` (first user gesture) builds the graph: sources → buses `bEng` (player engine, wind, rolling; goes through the cockpit / outside low-pass `Snd.lp`), `bWorld` (other pilots' engines), `bFx`, `bRadio` → master → compressor → output. `Snd.update()` runs every frame (also when paused: it fades the engine out). `Snd.level()` = RMS of the output (tests and mic meter).
- `EngineVoice(snd, out, kind, opts)`, `kind` = `engineKind(AC)`: `piston` (firing frequency = rpm/60 × cylinders/2 through a custom `PeriodicWave`, a detuned copy for the twin beat, a sub-octave, intake noise, propeller whoosh chopped at the blade-pass frequency, combustion jitter), `fan` (Mistral: pink-noise rumble, roar, high-pitched fan whine) or `jet` (military: rumble, roar, hiss, two inharmonic turbine lines, afterburner rumble + crackle). `update(engineParams(ac, rpm, thr, {...}))` sets everything with `setTargetAtTime`. The piston voice is much quieter at idle (mix × (0.3 + 0.7·thr)): the master compressor otherwise flattens the level.
- Player extras in `Snd.update`: Doppler from the camera velocity (cinema flyby / ground shots), distance attenuation and filtering outside the cockpit, wind (∝ speed^1.7), runway rumble and tyre noise (ground speed), brake squeal, stall buffet, gear / flap motor, gear thunk at the end of travel, afterburner thump. `Snd.touchdown(vs)` (from `onTouchdown`), `Snd.crash(power, water)`, `Snd.explosion`, `Snd.scrape`, `Snd.thunk`, `Snd.burst({...})` (filtered noise envelope, base of the one-shots), `Snd.tone`, `Snd.beep`, `Snd.squelch` / `Snd.babble` (radio).
- Other pilots' engines (`Snd.remote(key, ac, thr, dist, approach)`, called by the online extension for the 3 nearest): one `EngineVoice` each, removed when not refreshed in a frame.
- Settings (T window, « Audio »): general, engine & effects, radio, pilots' voices, tower voice on / off, subtitles on / off. N mutes everything (`DB.settings.sound`).

**Crash (`crashStart`, `crashTick`, `crashCam`, `crashClear`, `WRK`, `CRASHFX`, `FXG`)**
- `crash()` calls `crashStart()` (wrapped in try / catch: a graphics failure still shows the dialog). The plane stays visible as a rigid wreck (`wreckStep`, ≤ 1/60 s steps from `crashTick` in `animate`, **independent of `S.paused`** so the animation continues behind the « Crash » dialog; `userPaused` / ad pause stop it): impact velocity kept, gravity, bounces (restitution 0.2), sliding friction 8 m/s², tumbling, terrain normal from `terrainGrad`, deck, water (splash, floats 3 s then sinks, no fire).
- `charPlane()` swaps all materials of the model for charred clones (the originals are shared with the template, never edit them) and hides Points / flames; `shedParts()` detaches ailerons, elevator, rudders, props, gear and flaps (`scene.attach`) as ballistic debris; `spawnShards()` adds panel shards in livery colours. `crashClear()` restores everything (parts back to their parents, original materials, hidden objects) and is called by `placeAtAirport` and `setAircraft`.
- `bigImpact()` at the first ground contact: fireball (size from impact speed), dust ring, sparks, black smoke column, shockwave ring, scorch decal, `Snd.crash`. A mid-air breakup (airborne crash: overspeed) falls burning with a smoke trail and explodes on impact. Fire level depends on remaining fuel; the wreck burns ~25 s at full strength, fades by ~80 s, smokes ~2 min; `CRASHFX.fireSnd` drives the fire crackle loop.
- Particles: two `FxPool`s (`FXG.smoke` normal blending, `FXG.fire` additive, 1500 / 800 slots, half on Bas, double on Élevé / Ultra) = `THREE.Points` with a small shader (size in world metres, colours in display space, no tone mapping). `fxUpdate(dt)` runs every frame.
- `crashCam`: orbit around the wreck, pulling back, with impact shake, replaces every camera mode while `S.crashed && CRASHFX.active`. The dialog waits for the impact + 1.8 s (7 s at most).
- r128 has no `Quaternion.random()`; `Snd.tone` is a method (the cockpit filter is `Snd.lp`).

**Procedural destruction (`DST`, just before `crashTick`)**
- `DST.hit(p, radius, force, vel)` is the single entry point: bombs (17 m / 90), missiles (10 / 48), player bullets (1.6), player and enemy crashes. Damage below 2 accumulates on the building; above it, `fracture()` hides the instance and replaces it with an irregular grid of blocks (up to `PER` = 48 / 90 / 180 / 280 per tier) in a shared `InstancedMesh` per façade class (`CAP` 500–3600).
- The façade shader reads `aCut` (height in the building, 1 + bit mask of cut faces, original centre; 17 = rubble) and `aOff` (window offsets), so a fractured but standing building looks identical. Intact buildings lack these attributes: `defaultAttributeValues` keeps them at 0. Cut faces show slabs, columns and dark rooms.
- `stable()`: blocks not connected to the ground fall; when a storey keeps less than 42 % of its blocks, everything above collapses, crushing the floors below. Free blocks (`bodies`) break on landing and build up a rubble height map (`pile`). Roofs and rooftop units are animated through their original instance. When the pool is full, the oldest rubble is recycled, then the building simply sinks (`sink`).
- Buildings carry `{base, h, ang, cls, i, ref, roof, units, m0, top0, fr}`; `buildingAt` tests only the standing blocks of a fractured one.
- `DST.shatter` / `cutModel`: aircraft and vehicles are cut into Voronoi pieces by triangle, cached per type (about 8 ms the first time). Used for enemies and for the player's aircraft on hard ground impacts (the wreck is then hidden through `WRK.hidden`). `warm()` compiles the shaders during the map load.
- `DST.crater` = 40 recycled scorch decals (`MAT.crater`); the terrain itself is not deformed (see `IMP` for everything that is not a city building).
- Damage lasts until the map changes or a mission starts (`DST.repair()`); R does not repair. Not shared online.

**Impacts on everything else (`IMP`, just after `DST`)**
- `IMP` wraps `DST.hit` (any blast with R > 3 also calls `IMP.blast`), `DST.tick` and `DST.repair`; `IMP.clear()` runs in `loadMap` before the airports register their parts.
- `IMP.ground(x, z)` → `[material, y]` (herbe, sable, neige, roche, route, pont, eau) picks dust colour, crater and splash. Off-road blasts add a raised crater (`GEO.bowl`, 48 recycled); roads and decks only get the flat decal.
- `IMP.bullet(a, b, dmg, mine)` marches the segment in 1.4 m steps: façade (oriented hole, removed by `unmark` when the building fractures), structure, vehicle, tree, rock, ground, water. Enemy bullets leave marks but do no damage to the scenery. `IMP.probe(p, pad)` = what a missile or bomb touches besides buildings and ground.
- Trees and rocks are edited through their instances, with an undo list; dense-forest trees are remembered by cell + index (`felled`) and reapplied by `onForest` in `forestFill`. Cars (traffic and parked) become burnt wrecks (16 per type, recycled); lamps and traffic lights fall; destroyed street objects are remembered by rounded position (`isDead`).
- `IMP.reg / regAp` register weapon-only structures (`hp`, `mode: 'chute'` = topples: tower, cranes, Ferris wheel); they still do not collide with aircraft. `regProps` = runway, approach and PAPI lights. The carrier is scorched, never destroyed. Pedestrians are never hit: they run (`CL.fearT`).
- Damage lasts until the map changes or a mission starts. Not shared online. No measurable frame cost in Métropole (RTX 4060, Ultra: 11.3 ms before and after). Not measured on a phone.
- `explode(p, size)` uses the `FXG` pools (the old polygon fireball is gone).

**Interface design (Design extension; skill `.claude/skills/apple-design`)**
- Press feedback on pointer-down through the individual CSS property `scale` (`.btn`, `.tbtn`, tabs, touch buttons `.tbt.down`), so it never clashes with `transform`. Translucent materials: `.glass`, `.modal` scrim (blur follows `--sc`), toasts; `inset` top highlight. Springs in CSS are `linear()` easings (`--spring` no overshoot, `--spring-b` slight bounce for toasts); modal cards enter with `apSheet`.
- Touch sheets: on touch devices a modal card follows the finger 1:1 when its `.chead` is dragged (`pointerdown` / `setPointerCapture`, 4 px hysteresis, rubber band upward, 100 ms velocity history). On release `project(v)` (decay 0.998) decides: past 45 % of the height closes (`closeAllModals`), otherwise it springs back; `spring(from, to, v0, damping, response, …)` is a rAF integrator that keeps the release velocity and can be grabbed again mid-flight (`live` WeakMap). The entry animation is switched off while the modal stays open (otherwise clearing the inline style replays it) and a MutationObserver restores it on close. `#dialog` (crash) is not draggable. `window.SKYWAY_DESIGN = {spring, project, rubber}`.
- `prefers-reduced-motion` (cross-fades only, no scale), `prefers-reduced-transparency` (no blur, near-opaque), `prefers-contrast: more` (stronger lines, solid backgrounds). `body.touch #touchPad` is z-index 19, below the modals (20).

**Cameras**
- `chaseCam` (Poursuite): critically damped spring on the camera *offset* (so no lag at high speed), look-ahead, follows 28 % of the bank, FOV 60→82 with speed (+7 with afterburner), shake at high speed or high g.
- `cineCam` (Cinéma): auto director cycling `SHOTS` (chase, flyby, orbit, track, front, ground) every 5–8 s.

**Recording and replay**
- `REC` samples 10 Hz frames `[x,y,z,qx,qy,qz,qw,speed,thr,gear]`. It stops automatically on a crash, a teleport, or after 20 min.
- Saved under a separate localStorage key `skyway.replays.v1` (`RecStore`): max 6, oldest dropped if storage is full.
- The Records modal lists replays (▶ / export / delete). A single-replay JSON (`skywayReplay: 1`) can be loaded with Importer.
- Records and replays store `map`. `routeKey` and replay names are prefixed with the map name when the map is not Vallée.
- `startReplay` loads the replay's map and switches aircraft if needed; `exitReplay` calls `resetFlight`. Replay keys: Space, ← →, ↑ ↓, C, Esc.

**Touch and tilt**
- `IS_TOUCH` (or `?touch=1`, for testing on a desktop) adds `body.touch`.
- Touch controls (`TC_DEF`, `initTouchControls`, `tcLayout`, `tcTick`): each control is an absolutely positioned `.tc` in `#touchPad`.
  - Size unit `TC.tu` = 12 % of the short screen side (30–66 px) × the global scale; CSS uses `--tu`, per-control size `--s`, opacity `--op`. Safe-area insets come from `#touchPad`'s padding.
  - Types: `thr` (vertical slider, sets `S.throttle` directly from the finger position; jets get an afterburner zone above 100 % that holds `keys.shift` through `TC.ab`), `stick` (virtual stick → `TSTICK.p/r` through `stickCurve`, read in `updatePlane` before the tilt; drag down = climb), `hold` (sets `keys[key]`), `tap` (`padKey(key)` or `fn`).
  - Defaults are in `tu` from a bottom corner (`c: 'l' | 'r'`, centre `x`, `y`); `show()` hides controls out of context (reverse, flaps always shown; the « Roues » button is always visible and dimmed on fixed-gear types, stick vs. calibrate in tilt mode, weapons only while `SKYWAY_COMBAT.armed()`). `tcTick` runs from `updateHUD` (gear / flaps / brake / reverse / REC states, throttle position).
  - Layout editor (`tcEdit(on)`, ⚙ control or « Disposition des commandes tactiles… » in the T window): pauses the flight; drag to move, tap to select, global size, opacity, per-control size, hide / show, reset. `strict` controls (stick, calibrate) stay mode-dependent in the editor.
  - On touch the HUD is scaled with CSS `zoom: var(--hud)` (`min(w/1300, h/700)`, 0.58–1); the nav bar moves to the top centre, the mission panels to the bottom centre, and the keyboard-only parts (`#help`, `#sys`, PFD grid / throttle / stick, top-bar labels) are hidden.
- The Inclinaison button calls `toggleTilt` (iOS permission prompt; fullscreen and landscape lock are best-effort).
- `onOrientation` turns beta/gamma into a screen-space up vector. Roll = steering-wheel tilt, pitch = top edge toward you = climb, neutral = calibration (`TILT.p0`).
- Sensor events need HTTPS (or localhost).
- Landscape only on touch devices: the first touch calls `goLandscape` (fullscreen + `screen.orientation.lock('landscape')`, Android). In portrait, `#rotateHint` covers the UI and `refreshPause` pauses the sim (`portraitBlocked()`). iPhone Safari cannot lock orientation, so the overlay is the fallback there.

**Persistence:** `Store` (localStorage key `skyway.sim.v1`, in-memory fallback) and `DB`:
```
DB = {
  flights[],
  best{maxAlt, maxSpeed, longest, softest},
  settings{invert, sound, env{time, sky, fx}, ac, gfx, dynRes, map, pilot, room, wx{preset, from, base, gust, turb}, ctl{p, r, y, dead, expo, tilt}, audio{master, eng, radio, voice, tts, subs, range, mic: 'ptt'|'open'|'off'}, touch{scale, op, pos{id: {x, y (screen fractions), s, hide}}}},
  combat{unlocked, unlockedSol, best{levelId: {score, stars, time, ac}}, ac, start('base'|'carrier')},
  school{done{lessonId: {date, time}}},
  career{money, contracts, pax, kg, failed}
}
```
- Export/import JSON is available in the Records window.

## 9. Combat extension (IIFE after the main script)
**Wrapped globals** (pattern: `const _f = f; f = function(...){ ... _f(...) ... }`):
- `createPlane` → `createJet` for `ac.jet`.
- `applyAircraftCamera`: jet cockpit position.
- `updatePlane`: afterburner thrust/fuel, then `combatUpdate`.
- `animatePlaneParts`: flames, second rudder, missile pylons.
- `crash` → `fail()`.
- `resetFlight`: restarts the level.
- `loadMap`: ends the running mission and clears all units.
- `updateCamera`: camera shake.
- `drawRadar`: enemy blips, overlay drawing, UI tick.
- `drawMap`: enemies.
- `renderAircraft`: weapon rows.
- `renderRecords`: campaign table.

**Other pieces**
- `CB`: combat state, holding `hp, ammo, msl, flr, score, kills, shots, hits, enemies, bullets, missiles, flares, puffs, smokes, pending, goals, rtb, target, lockT, radarDown`.
- `UNIT` (hp, radius, score): drone 20/5/50, fighter 60/8/300, ace 180/8/1500, bomber 220/15/400, truck 40/8/150, aaa 60/6/200, sam 90/7/350, radar 120/9/500, inf 30/10/120, tank 160/6/350, depot 180/16/400.
  - `gunK` scales gun damage (tank 0.25, depot 0.4): armour needs bombs. `inf` = one merged 8-soldier mesh (`SQUAD_GEO`, vertex colours).
  - Ground groups with `march: [x, z]` and `speed` walk over the terrain toward that point, keeping their formation offset; `e.arrived` when within 40 m. Tank turrets track the player relative to the hull.
- AI per kind:
  - fighters: lead pursuit, evasion, terrain avoidance, gun bursts, missiles;
  - bombers: fly to base, tail gunner;
  - drones: orbit;
  - trucks: drive −Z on the road;
  - AAA: flak;
  - SAM: missile every 9 s (16 s once the radar is destroyed), only if the player's AGL > 60;
  - radar: rotating dish;
  - infantry: small-arms bursts at a player below 350 m AGL within 650 m.
- Weapons:
  - bullets: segment-vs-sphere hit test;
  - player gun: 18 rounds/s at 950 m/s, plus aircraft velocity;
  - missiles: lead pursuit, player 480 m/s turning 3.2 rad/s, enemy 360 m/s turning 2.1 rad/s;
  - lock: < 3.2 km and within 0.33 rad, takes 0.9 s;
  - flares: 75 % chance to decoy each incoming missile;
  - bombs (`dropBomb`, `updateBombs`, `blast`): released under the fuselage (twins) or alternately under the wings with the aircraft velocity, gravity plus light drag (`BOMB_DRAG`), blast radius `BOMB_R` 38 m (up to 240 + 120 on a direct hit) on ground units only; the player takes damage within 60 m of the blast;
  - CCIP (`ccip()`): integrates the same trajectory in 0.05 s steps until it meets `groundAt`; the overlay draws the impact circle, the fall line and « LARGUEZ » (red) when a ground target is inside the blast.
- `LEVELS` (9), each with `{id, track?, name, diff, base, wx, time, air?, brief, tips, spawn[{kind, n, at, spread, alt, skill, msl, delay, speed, toward, escort, march}], goals[{kinds, label}], rtb?, fail?('convoy'|'bombers'|'reach'), failMsg?}`.
  - Two series unlocked separately: air superiority (1–6, `DB.combat.unlocked`) and `track: 'sol'` ground attack (7 Dépôts de carburant, 8 Colonne blindée, 9 Tête de pont, `DB.combat.unlockedSol`). Helpers `trackIdx`, `isUnlocked`, `nextInTrack`; the campaign window shows one section per series.
  - `fail: 'reach'` fails the mission when a marching unit arrives.
- Scoring: kills + 3·time left (vs `CB.timeLimit`) + 10·hp + 1000·accuracy.
  - Stars: 1 for completing, +1 if hp ≥ 60, +1 if time ≤ 60 % of the limit.
  - Completing a level unlocks the next one.
- Stopping on any runway or on the carrier deck during combat repairs and rearms.
- Departure option (`DB.combat.start`, campaign window): base, or carrier (`CARRIERS[0]`, catapult start).
  - A carrier start ignores `air` starts and adds transit time: `CB.timeLimit = L.time + dist(carrier, base)/160 + 25`.
  - Return to base is satisfied by stopping at `L.base` OR on the carrier.
  - `startLevel` first `switchMap('vallee')` if needed. The level-3 convoy uses the literal road x = 90.
- Impacts (enemy crashes, wrecks, bullets, missiles, terrain avoidance) use `groundAt` (water and deck included).
- Combat HUD: full-screen `#cbOverlay` canvas (gunsight, CCIP, target brackets, lock diamond, lead circle, off-screen arrows, damage vignette), `#cbPanel` (gun, missiles, flares, bombs, score), `#cbBanner`, `#cbModal`.
- Custom levels: `startCustom(L)` runs a level object outside `LEVELS` (no briefing, no record, no unlock; `time: 0` = no limit). `succeed` / `fail` call `L.onWin()` / `L.onFail(reason)` instead. `curL()` returns `CB.custom || LEVELS[CB.level]`.
- **Weapons in free flight** (`CB.free` = aircraft id, `setFree`, `armed()` = mission or free): every `mil` aircraft is armed outside missions, with no enemies, goals or score. Switched on by the `updatePlane` wrapper, off for civil types, missions and replays; `placeAtAirport` resets the loadout. Use `armed()` for anything about weapons and `CB.active` for anything about missions. `#cbPanel.free` is the short panel (it swaps with `#help`); sight and CCIP show only in the air and not in the Cinéma camera. Bombs are locked while the gear is down (Space is also the brake key). Player bullets, missiles and bombs destroy buildings (`DST`, §8). Not shared online.
- `window.SKYWAY_COMBAT = {state: CB, armed, startCustom, abort, openCampaign, button, _test}` (`_test` exposes `dropBomb`, `updateBombs`, `ccip`, `updateEnemies`, `isUnlocked`, `LEVELS` for headless probes).

## 9b. Online extension (IIFE after the combat extension)
**Model:** one session at a time, full mesh peer-to-peer, at most `MAX_PEERS = 8` pilots (the extras are ignored and the log says so). There is no host and no authority: each client simulates only its own aircraft.
- Discovery: Trystero BitTorrent strategy. `joinRoom({appId: APP_ID}, 'session-' + CODE)` announces on public WebTorrent trackers (`wss://`), which only relay encrypted WebRTC offers and answers.
- Game data then flows directly between browsers over WebRTC data channels. Peers behind a strict NAT or firewall may fail to connect (`onJoinError` is logged); a TURN server would be needed for them.
- Discovery takes about 10–30 s.
- Session code: `cleanCode` (A–Z, 0–9, `-`, max 24). The pilot name is `cleanName` (max 16, no `<>` or control characters). Both persist in `DB.settings.pilot/room`.
- `?session=CODE` in the URL pre-fills the code (« Copier le lien »). Joining another session leaves the current one.

**Actions** (Trystero `makeAction`):
- `hi` = profile `{n, ac, map}`: sent to each new peer, and to everyone after `setAircraft` / `loadMap` (both wrapped).
- `st` = state at 12 Hz: `[t, x, y, z, qx, qy, qz, qw, speed, throttle, gearPos, flags, flapPos]`. `flapPos` is optional (older clients omit it). Flags: 1 on the ground, 2 crashed, 4 afterburner, 8 hidden (replay or invisible).
- `chat` = text (max 200 chars, at most 6 messages per 4 s per peer). Incoming text is shown with `textContent` only.
- All incoming data is validated: finite numbers, aircraft id in `AIRCRAFT`, map id in `MAPS`, quaternion length.

**Remote planes**
- `createPlane(AIRCRAFT[ac])` (template clone, cheap) plus a name/distance `Sprite` (`sizeAttenuation: false`, `depthTest: false`).
- Both are added to `scene` (not `worldGroup`) and shown only when the peer is on the same map, not hidden, and sent data less than `STALE = 6` s ago.
- Interpolation runs 150 ms in the past (`DELAY`), on the sender's clock mapped with `off` = min(receive − send), which drifts slowly upward. When data runs out it extrapolates for up to 0.4 s.
- `animRemote` animates gear, props, blades and flames from the received state.

**Hooks** (wrapping pattern): `updateWorld` sends our state, updates the peers and refreshes the UI every 0.5 s. Also wrapped:
- `drawRadar`: cyan blips + names;
- `drawMap`: cyan arrows + names;
- `setAircraft` and `loadMap`: re-announce the profile.

**UI**
- `#olModal`: pilot name, session code, Rejoindre / Quitter / Copier le lien, tracker status (`getRelaySockets`), list of pilots (aircraft, distance, altitude or other map), chat log.
- Opening any window pauses only the local plane.

**Voice chat (inside the online IIFE, `VC`, `window.SKYWAY_ONLINE`)**
- The mic is one audio stream added with `room.addStream(stream)` (Trystero 0.25: `addStream(stream, {target, metadata})`, `removeStream`, `room.onPeerStream = (stream, peerId) => …`), muted (`track.enabled = false`) until talking; peers that join later get it from `onPeerJoin`. Asked once after « Rejoindre » unless `AUD.mic === 'off'`; a refusal falls back to listen-only.
- Modes (`AUD.mic`): `ptt` (hold ² / `, the « Maintenir pour parler » button or the touch « Parler » control), `open`, `off`. State flag **16** in the `st` packet = transmitting; the UI shows `◉` next to the speaker, `#vcBadge` shows who talks.
- Received streams play in hidden `<audio>` elements (not through Web Audio: Chrome gives silence for remote streams routed to an AudioContext without a media element). Volume = `AUD.voice`; with `AUD.range` it falls linearly to 0 at 30 km and is 0 on another map.
- Remote engines (`Snd.remote`) and a fireball when a remote pilot's `st` flag 2 first appears (`crashRemote`).
- Mobile app: `RECORD_AUDIO` / `NSMicrophoneUsageDescription` in `app.json`, `mediaCapturePermissionGrantType="grant"` on the WebView; `privacy.html` describes the microphone.

**Testing:** `window.SKYWAY_P2P_LIB`, if defined before « Rejoindre », replaces the Trystero import, so headless tests can use a mock `{joinRoom, getRelaySockets}` (add `addStream`, `removeStream` and a stubbed `navigator.mediaDevices.getUserMedia` for the voice chat). A real two-browser test is possible by driving two headless Edge instances (separate `--user-data-dir`) through the DevTools protocol.

## 9c. School & transport extension (last IIFE)
**Payload**: wraps `updatePlane`. Mass factor `m` = (contract mass) × (lesson mass); for non-jets it temporarily sets `AC.thrust / m`, `AC.stall · √m`, `AC.vr · √m` around the original call, then restores them. Contract mass = 1 + 0.35 × load fraction (passengers count 0.8 of the seat fraction).

**Transport contracts** (`CT`, `OFFERS`):
- `makeOffer(from?)`: random pair of non-carrier airports on the current map (12 % chance of a freight delivery to the carrier, ≤ 320 kg). Freight 60–4400 kg (`CARGO` list, some fragile) or 1–70 passengers. `urgent` (delay ×0.8, pay ×1.4), `fragile` (pay ×1.2, hard landings cost more).
- Delay = distance / (0.75 × vmax of the slowest capable aircraft) × 1.45 + 240 s. Pay = (180 + km × (pax: 30 + 4·n, freight: 35 + kg/45)) × modifiers.
- `acceptOffer`: must be on the ground; switches to the smallest capable aircraft if needed, starts a `mission` trip from → to (nav bar, ILS) and places the plane at the origin.
- `contractTick` (per physics step): timer; passenger comfort loses points for |g − 1| > 0.45, bank > 30°, pitch > 18° / < −10°, sink > 9 m/s, stall warning and strong turbulence.
- `finishLanding` is wrapped: landing at the destination after take-off calls `completeContract` (pay: on time / early bonus / late penalty, comfort for passengers, landing grade; 1–3 stars; logs a « Transport » flight; adds a new offer from that airport). A crash loses the contract (`DB.career.failed`). Changing map or starting another flight cancels it.
- `#ctPanel` (bottom left, hides `#help`): load, destination, timer, mass and Vr, comfort bar, expected pay, Abandon.

**Pilot school** (`LESSONS`, `TUT`): 7 lessons on Vallée (switches map, sets the lesson weather and restores `WX` afterwards).
- Lessons: vol1 Premier vol (Alouette), vol2 Approche et atterrissage (Alouette, air start 2.9 km out), cargo1 Cargo lourd (Atlas, mass 1.3, circuit back to runway 36), ligne1 Approche ILS en liner (Mistral, 4.5 km out), chasse1 Postcombustion et voltige (Épervier), chasse2 Armement (Titan, drones + depot via `startCustom`), chasse3 Appontage (Harfang, 1.9 km behind the carrier).
- Steps `{t, ok(), hold?, sum?, hint?}`: `ok` is polled every physics step; `hold` seconds must be continuous unless `sum`. Hints appear after 20 s on a step. `TUT.st` holds lesson state (cumulative roll for the barrel roll, `tab` pressed).
- `airStart(o)`: `{ap, lx?, lz, h, speed, thr, gear?, flaps?}` in the airport frame, heading toward local +Z. `NAV.lock` makes nav and ILS target the lesson airport.
- `#tutPanel` (top centre; `body.tut` moves `#cbBanner` down): step text, progress bar, Passer / Recommencer (R) / Quitter. A crash or a failed custom combat shows « Leçon interrompue »; success stores `DB.school.done[id]`.

**Missions hub** (`#msModal`, `window.SKYWAY_MISSIONS = {open(tab), toggle, startLesson, stopLesson, acceptOffer, refreshOffers, cancelContract, offers, tut, ct, LESSONS}`): tabs École / Transport / Combat. Combat opens `#cbModal`, which gets the same tab bar. `renderRecords` is wrapped to add transport totals and school progress.

## 9e. Radio extension (control tower ↔ pilot)
- `window.SKYWAY_RADIO = {toggle, request(kind), settingsChanged, _test}`. Key **0**, top-bar « Radio » button or the touch « Radio » control open `#atcBox` (frequency from the airport id, tower name and distance): Décollage, Approche, Météo, Position, MAYDAY (disabled when not applicable: takeoff only on the ground, approach and mayday only in the air).
- A request = the pilot's call then the tower's answer (and the pilot's read-back for clearances), built by `msg(f => …)` which produces two versions of the same sentence: text (digits, `270°`, `8 kt`) and speech (`deux sept zéro degrés`, `huit nœuds`). Content: callsign (registration spelled in NATO letters, or the military name), tower name, wind (`S.windFrom`, `S.windSpd`, gusts from `WX.gust`), active runway (`rwyOf`: from heading, position or wind), QNH (1006–1022 from the map id), cloud base (`MAP.clouds[0]`), position / heading to the airport. MAYDAY and approach set `NAV.lock` to that airport (so the nav bar and ILS point to it).
- Automatic calls every 0.7 s (`tick`, 6 s between calls, none during combat): « décollage noté » once airborne after a takeoff clearance, landing clearance on final (ILS valid, < 5 km, < 1200 m AGL), gear reminder (retractable gear up, < 3.5 km, < 450 m), taxi-off call after the touchdown (`onTouchdown` is wrapped).
- Speech: `speechSynthesis` with the French voices (tower voice 0, pilot voice 1 or the same one at another pitch), a queue (`R.queue`) with a 22 s safety timeout; around each transmission `Snd.squelch()` clicks and radio static (`Snd.radioOn`). Without a voice (or with `AUD.tts` off, or sound muted) subtitles still show (`#atcLog`, 16 s) and a radio babble plays when sound is on.

## 9d. Platform extension: web ads, SEO, mobile app (last IIFE)
**SEO (in `<head>` / top of `<body>`)**: descriptive `<title>` and meta description, canonical URL, Open Graph and Twitter cards (`og-image.png`), `VideoGame` JSON-LD, icons and manifest, preconnects to the CDNs, a visually hidden `<h1>` (`.sr-only`), a `<noscript>` block, and « Guide du pilote · Confidentialité » links in the help panel (`.sitelinks`). The absolute URLs (`https://w2001-rf.github.io/skyway-3D-simulator/`) are repeated in `index.html`, `guide.html`, `privacy.html`, `sitemap.xml`, `robots.txt` and `mobile/src/config.ts`: change them all together for a custom domain.

**Web ads (AdSense H5 Games Ads, Ad Placement API)**
- `ADSENSE_CLIENT` (`ca-pub-` + 16 digits) at the top of the IIFE; empty = no ad script at all. Same ID in `guide.html` (`ADSENSE_CLIENT`, `ADSENSE_SLOTS`).
- No banner over the game: only interstitial `adBreak({type: 'next'})` at natural breaks, through `adBreak(name)`:
  - `resetFlight` after a flight ended (`AD.ended`, set by the wrapped `crash` and `finishLanding`), name « recommencer »;
  - `switchMap`, name « carte ».
- `adBreak` does nothing until `AD.played` ≥ `MIN_PLAY` (150 s counted while `!S.paused`); Google adds its own frequency cap (`data-ad-frequency-hint` 180 s). `?adtest=1` sets `data-adbreak-test="on"`.
- `beforeAd` / `afterAd` set `S.adPaused`, which `refreshPause` includes (so the sim and the engine sound pause during an ad).

**Mobile app bridge**
- `APP` = `window.SKYWAY_APP` (injected by the app before the page loads) or `?app=1` for desktop testing. In app mode: no AdSense, `body.app`, and the flight pauses when the page is hidden.
- Page → app: `window.ReactNativeWebView.postMessage(JSON)` with `{type: 'ready'}`, `{type: 'adBreak', name}` (same rules as the web ad breaks; the app applies its own cap and shows an AdMob interstitial), `{type: 'haptic', kind: 'crash'|'land'}`, `{type: 'privacyOptions'}`.
- App → page: `window.SKYWAY_PLATFORM = {app, adBreak, back(), pause(), adShowing(on), privacyLink(on), _ad}`. `back()` dispatches Escape through `padKey`; `privacyLink(true)` adds a « Choix publicitaires » link to the help panel when AdMob requires a way to reopen the consent form.

**`mobile/` (Expo SDK 58, React Native 0.88, TypeScript)**
- `App.tsx`: landscape lock, hidden status / navigation bars, splash held until `ready` (12 s fallback), `initAds()`.
- `src/GameScreen.tsx`: full-screen `react-native-webview` on `GAME_URL`, message handling, Android back button, background pause, haptics (`expo-haptics`), keep-awake, links other than the game page opened with `Linking`, offline / error overlay with retry.
- `src/ads.ts`: UMP consent (`AdsConsent.requestInfoUpdate` → `loadAndShowConsentFormIfRequired` → `canRequestAds`), then `mobileAds().initialize()` and a preloaded `InterstitialAd`. Cap: none in the first 3 min, 4 min between ads (`src/config.ts`).
- `src/config.ts`: `GAME_URL`, production ad unit IDs (empty = Google test units, always test units in `__DEV__`). `app.json` holds the AdMob App IDs (currently Google's public test IDs), the bundle ID `io.github.w2001rf.skyway`, and the plugin config.
- Tilt steering uses the page's own `deviceorientation` code inside the WebView (no native sensor bridge).
- Native module ⇒ development build required (`npx expo run:android`, or EAS). `android/` and `ios/` are generated (Continuous Native Generation) and gitignored: configure through `app.json` only. Checks: `npx tsc --noEmit`, `npx expo lint`, `npx expo-doctor`, `npx expo export`.

## 9f. Desktop app (`desktop/`, Electron, Windows x64)
- `index.html` stays the only source. `scripts/prepare.js` copies it with `guide.html` and `privacy.html` into `desktop/www/` (generated, gitignored) and swaps every CDN URL for a file in `www/vendor/` (three r128, the two example scripts, Trystero bundled by esbuild, woff2 fonts). Each swap must match exactly once, or the build stops: **after changing a CDN URL, or the `olLink` line of the online extension, update `PAGES` in `prepare.js`**.
- `main.js` serves `www/` at `app://skyway/` (secure, stable origin: localStorage, microphone, ES modules) with a CSP that blocks every remote resource except `wss:` (online mode). No ads (AdSense only starts over `https:`). « Copier le lien » gives the website URL.
- F11 = full screen (remembered in `userData/window.json`). Hidden or covered window: the flight pauses and `Snd.ctx` is suspended, except online. Guide and privacy open in a second window, web links in the browser.
- Release: push a tag `desktop-vX.Y.Z` equal to `version` in `desktop/package.json`; `.github/workflows/desktop-release.yml` builds the installer and the portable exe and publishes the GitHub release with `RELEASE_NOTES.md`. The files are not signed (SmartScreen warning).
- Testing: start the exe with `--remote-debugging-port`, a throwaway `--user-data-dir`, and `--disable-features=CalculateNativeWinOcclusion` (a covered window gets no `requestAnimationFrame`).

## 10. Known caveats / gotchas
- The help panel starts closed when the window is under 950 px high (it would cover the instruments); H or « Commandes » opens it.
- A lofted surface seen from inside must go through `inward()` (faces and normals), not `flipWinding()` alone, or it is lit backwards.
- Water reflections: `waterSSR` ignores hits closer than 45 m, otherwise the player's own aircraft gives a dotted reflection (the sea still mirrors it through `MIR`).
- Audio in headless Edge: `AudioContext` runs with `--autoplay-policy=no-user-gesture-required`, so `Snd.level()` can verify that each engine type produces sound and follows the throttle. `requestAnimationFrame` does not run, so call `Snd.update()` / `crashTick` / `fxUpdate` yourself (`setInterval`). Taps on the phone controls were tested through DevTools mobile emulation; with the software renderer, stub `renderer.render` while sending touch events or they starve. Nothing here was tuned by ear: levels were only measured.
- Terrain blocks many straight-in approaches (the survey probe measures clearance under a 3° path): on Vallée, VAL 36 is clear only within about 4.7 km (an 800 m ridge beyond), VAL 18 is cut by a 193 m hill at 2.8 km; LAC, NOR, SUD, EST and COT are clear from the south, CIM from the north; Hautes-Alpes has almost no clear straight-in approach. Place air-start lessons and scripted approaches inside the clear zone.
- The main script resets `settings.ac` to 'sirocco' when the saved id is unknown, because jets are defined later. The extension restores the saved jet from `Store.load()`.
- localStorage is blocked in claude.ai artifact previews. Records then live only for the session; Export works.
- `setAircraft` refuses while airborne. `startLevel` works around this by setting `S.crashed = true` before switching.
- Two `keydown` listeners exist (main + combat). Tab needs `preventDefault`; inputs and selects are ignored.
- Enemy/particle systems create a material per puff (capped at `GFX.puffs`, 250–900). Watch performance if you add more effects.
- New static scenery should respect the `GFX` budgets. Batch repeated small meshes with `instanced()` or per-tile instancing, because draw calls are the main cost. Typical frame: about 80 (Bas) / 160 (Élevé) / 230 (Ultra) draw calls.
- Scenery must go in `worldGroup` (not `scene`), or it survives map changes and leaks.
- `surfaceAt` and `deckAt` return shared objects (`SURF`, `DK`); copy the fields before calling them again.
- Map generation is synchronous: ~70 ms for heights, plus the color map (~0.2 s at 1024 px, more at 2048), plus the cities (the Métropole has ~10 000 buildings). In software rendering (SwiftShader) a full `loadMap` takes 0.75–1.5 s. `switchMap` shows `#loading` first.
- First realism pass, before §4b (colour management, sky/fog, clouds, water, terrain detail, vegetation, glass, airports): draw calls equal or lower than before (headless, one frame near an airport: Élevé 150–231 vs 175–244, Bas 114–162 vs 115–157), map loads unchanged; startup ~+1 s in SwiftShader (mostly compiling the richer shaders). Per-pixel cost is higher (terrain HQ ≈ 16 texture fetches, PBR water and glass); dynamic resolution absorbs it. Before/after screenshots: a fixed shot set rendered headless (`probe_shot2.js` / `shots.ps1` in the scratchpad).
- City materials and geometries (`MAT.bldgOffice`, `MAT.bldgFlat`, `MAT.roof`, `MAT.park`, `MAT.parkTree`, `MAT.cg_*`, `GEO.bldg`, `GEO.roof`, `GEO.parkTree`) are created once by `cityMats()` and kept across maps; each city's instanced meshes use geometry clones (disposed with the map).
- Enemy units and their bullets and missiles ignore buildings (combat only runs on Vallée, whose towns are away from the mission areas).
- Headless Edge does not run requestAnimationFrame. Test physics by calling `physicsStep(1/120)` in a loop.
- `GFX`, `GPU` and `DB` are read before `init()`. `DYN` is declared next to `animate` and must exist before `init()` runs.
- `center(e)` and the temp vectors are shared; clone them before storing.
- Aircraft models are cached per type and cloned. Enemy wrecks clone their materials before darkening them; do the same for any per-instance material change.
- Livery canvases are painted the first time a type is built (about 0.1–0.3 s per type at `GFX.tex = 2`). Enemy types are built when they first spawn.
- The HTML contains a comment with the literal text `</body>` (before the combat extension). Test harnesses that inject scripts must insert before the LAST `</body>`.
- GitHub Pages serves the game as a *project* site under `/skyway-3D-simulator/`. Crawlers only read `robots.txt` and AdSense only reads `ads.txt` at the domain root, so with the github.io URL submit `sitemap.xml` in Google Search Console, and use a custom domain (or a `w2001-rf.github.io` user-site repo) for `ads.txt`.
- AdSense Auto ads must be disabled for the game page (AdSense › Ads › By site / URL exclusions), otherwise Google may overlay banners on the canvas. Only `guide.html` should use Auto ads.
- AdSense is not allowed inside apps: the page skips it when `window.SKYWAY_APP` is set, and the app uses AdMob instead. Keep it that way.
- Test the touch layout with DevTools mobile emulation (`Emulation.setDeviceMetricsOverride` + `setTouchEmulationEnabled`, then `Input.dispatchTouchEvent` for gestures): with `--screenshot` the viewport differs from the window size, so the layout is wrong in those shots.
- Headless Edge enforces a minimum window width of about 500 px: phone-width screenshots are cropped, not reflowed. Measure layout with `innerWidth` / `scrollWidth` instead.

## 11. Suggested next steps for Claude Code
1. Split into modules with Vite:
```
   src/
     world/    (terrain, airports, scenery)
     flight/   (physics, wind, aircraft)
     ui/       (hud, map, radar, modals)
     nav/
     combat/   (units, ai, weapons, levels)
     store/
```
   - Replace the function-wrapping hooks with explicit events/hooks.
2. ~~Fixed-timestep physics loop~~ (done, 120 Hz).
3. Add unit tests for the coordinate helpers (`compassOf`, `toLocal`/`toWorld`), wind, landing grading and the scoring formula.
4. ~~Gamepad controls~~ (done). Pool the bullet/puff meshes.
5. Moving carrier (wind over deck), aircraft parked on the deck. ~~Landing aids~~ (done: PAPI, meatball, ILS needles).