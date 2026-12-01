# 03 — Environments, Skies, Weather & Genres Catalog

Quick lookup table — pick directly without reading `environments.js`, `sky.js`, `weather.js`, or `moods.js`.

## 21 Built-In Environments (`world.env`)

> **★ v2 Upgraded** sets feature sculpted terrain/moldings, multi-tier trees/balconies/powerlines, contact shadows, mist ribbons, and upgraded Ligne Claire backdrops.

| Env ID | Tier | Default Sky | Key Landmarks & Anchors |
| :--- | :---: | :--- | :--- |
| `haunted_mountain` | **★ v2** | `night_clear` | Curving stone trail, mossy embankments, POS 3 signpost, tent & campfire, mossy Gapura Candi Bentar + red lanterns, drifting mist, moonbeams. Anchors: `signpost`, `tent`, `campfire`, `gapura`, `path` |
| `twilight_shrine_trail` | **★ v2** | `twilight` | 4-Layer Detailed Kit preset: winding stone trail, red Torii gate + lanterns, campfire, glowing mushrooms, radio tower. Anchors: `gate`, `signpost`, `camp` |
| `city_street` | **★ v2** | `night_city` | Wet asphalt, puddles, manholes, storefronts w/ striped awnings, balconies, utility poles + sagging 3D power lines, neon signs, detailed vending machines, skyline. Anchors: `crosswalk`, `sidewalkL`, `sidewalkR` |
| `forest` | **★ v2** | `twilight` | Sculpted woodland floor, winding stone-bordered path, framing trees, 5-tier pines, blossoms, crag rocks, ferns, fallen log, campfire, mist. Anchors: `campfire`, `path` |
| `cafe` | **★ v2** | `golden_hour` | Brick interior, exposed ceiling rafters, crown molding, espresso counter, steaming coffee + books on tables, framed art, pleated curtains, detailed street + powerlines outside window. Anchors: `counter`, `table` |
| `bedroom` | **★ v2** | `night_city` | Crown moldings, beams, AC split unit, wall shelf, framed art, desk clutter, bed, pleated curtains, skyline outside window. Anchors: `bed`, `desk`, `window`, `door` |
| `living_room` | std+ | `golden_hour` | Sofa, TV, rug, lamp, pleated curtains, bookshelf, skyline + treeline outside. Anchors: `sofa`, `tv`, `door` |
| `classroom` | std+ | `day_clear` | Chalkboard (`envOptions.boardText`), school desks, lockers, clock, pleated curtains. Anchors: `board`, `teacher`, `door` |
| `school_hallway` | std+ | `dusk` | Long corridor, lockers (`envOptions.lockerColor`), EXIT sign, glass doors. Anchors: `end`, `lockers` |
| `hospital_corridor` | std+ | `night_clear` | Tiled corridor, handrails, gurney, WARD 4B sign, eerie ceiling panels. Anchors: `end` |
| `office` | std+ | `day_cloudy` | Cubicles, glowing monitors, water cooler, large skyline windows. Anchors: `boss` |
| `convenience_store` | std+ | `night_city` | Shelves, glowing drink fridges, register counter, night street outside. Anchors: `counter`, `fridges` |
| `rooftop` | std+ | `sunset` | Concrete deck, railings, stairwell hut (`doors.stairs`), water tank, AC units, skyline + mountains. Anchors: `edge`, `hut`, `bench` |
| `park` | std+ | `day_clear` | Paver paths, fountain, benches, lamps, optional `envOptions.sakura: true`. Anchors: `fountain`, `bench` |
| `beach` | std+ | `golden_hour` | Sandy shore, animated ocean & foam, palms, umbrella, towel. Anchors: `shore`, `umbrella` |
| `suburb` | std+ | `day_clear` | Paved street, houses, picket fences, mailboxes, car, hills. Anchors: `houseL`, `houseR` |
| `alley` | std+ | `storm` | Brick walls, pipes, dumpster, trash bags, puddles, neon lamps. Anchors: `dumpster`, `end` |
| `elevator` | std+ | `night_clear` | Metal cab (`envOptions.floorLabel`), sliding `doors.elevator`, dark corridor beyond. Anchors: `doors`, `corridor` |
| `castle_hall` | std+ | `dusk` | Stone hall, pillars, banners, flickering wall torches, dais & throne, snowy mountains. Anchors: `throne`, `aisle` |
| `spaceship` | std+ | `space` (locked) | Bridge consoles, glowing floor strips, viewport showing ringed planet & moon. Anchors: `captain`, `window` |
| `studio` | std+ | `day_clear` | Cyclorama backdrop (`envOptions.color`), plant, floor lamp. Anchors: `center` |

## 17 Sky Presets (`world.sky`)

`day_clear`, `day_cloudy`, `golden_hour`, `sunset`, `twilight`, `dusk`, `dawn`, `night_clear`, `night_city`, `overcast_rain`, `storm`, `blood_moon`, `foggy_dread`, `space`, `aurora`, `fantasy_pastel`, `toxic_green`.

Optional `world.skyOverrides`: `{ stars, ufos: 1, clouds: { cover, speed }, moon: { az, el, phase } }`.

## 11 Weather Effects (`world.weather`)

`null` (off), `rain`, `heavy_rain`, `snow`, `dust`, `fireflies`, `embers`, `petals`, `leaves`, `ash`, `spores`, `bubbles`.
Adjust density with `world.weatherIntensity` (default `1`).

## Genre / Mood Presets (`genre`)

Automatically styles lighting, fog, post-grade, camera shake, default weather, and caption style:
- **Thriller / Horror:** `horror`, `psychological_thriller`, `folklore_horror`, `horor_lokal`, `found_footage`, `survival`, `creepypasta`, `mystery`, `crime_noir`, `noir`
- **Story / Everyday:** `storytime`, `ligne_claire`, `slice_of_life`, `cozy`, `wholesome`, `romance`, `comedy`, `drama`, `sad`, `tragedy`, `reddit_story`, `facts_explainer`
- **Genre / Spectacle:** `action`, `adventure`, `scifi`, `cyberpunk`, `fantasy`, `fairytale`, `historical`, `motivational`, `kids_cartoon`
