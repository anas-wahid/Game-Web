# Game-Web

**Mill 04** is a first-person walkthrough of an abandoned factory at sunset. Explore the original six sections and a west wing on every level, from the flooded turbine hall to the rooftop water tower. On the way back, look for the red B1 sign.

![Sunset from the rooftop of Mill 04](Rooftop.png)

Download **[Mill 04.html](Mill%2004.html)** and open the saved file in Chrome or Edge with WebGL 2 and hardware acceleration enabled. The standalone copy includes the engine, sound, shaders and textures. It runs offline. The red REC indicator and elapsed time simulate a body camera. No camera or microphone access is used.

## Controls

| Input | Action |
| --- | --- |
| Click the scene once, then move the mouse | Look around with a visible cursor. Move to either side edge to keep turning |
| W A S D | Hold W to follow the camera, A or D to strafe, and S to back up |
| Arrow keys | Walk forward or back and turn |
| Run button or R | Toggle running on floors and stairs. Clicking Run also activates mouse steering |
| Hold Shift | Run temporarily while walking |
| Hold C | Crouch |
| L | Switch the basement flashlight on or off |
| H | Hide or show the camera graphics |
| M | Mute or restore sound |
| F | Toggle fullscreen |
| Click the scene again | Pause mouse steering while retaining keyboard movement |
| Esc | Stop moving and pause mouse steering |

On a touchscreen, move with the lower-left control and drag elsewhere to look around. Audio starts on interaction.

## Getting to the west wing

Walk to the foot of the stairs, turn around and go through the [doorway marked **WEST 01**](West%20entrance.png). Turn left into the mess hall. On levels 1 to 3, follow the main aisle and take the second doorway near the far end to loop back to the east wing. Each floor now covers 24 by 24 metres before walls and furniture.

![The cinema in the west wing](Cinema.png)

## The haunted basement

From the starting point, take the **left flight beneath the red B1 sign**. At the landing, turn right, cross to the opposite flight and turn right again. Step off the last stair, turn left and follow the flooded passage under the brick arches. Watch the far end and listen for a knock. The boiler room is on your left. Turn around at the sealed gate and follow the illuminated exit back to the stairs.

For the turbine hall, keep walking straight ahead when you step off the last stair and pass through the WEST B1 doorway. Return through that doorway to get back to the stairs.

The flashlight turns on as you descend. Press **L** or tap the lamp indicator on a touchscreen to switch it off or on. The basement features brief light changes, sudden sounds and a ghostly figure. The **M** key mutes the audio.

## Floor guide

You start in Assembly facing the east staircase. Walk onto the right flight to climb. At the windows, turn left, cross the landing and turn left again to continue up. On the next floor, step off the stairs and turn back toward the UP sign for the next pair of flights. Follow the DOWN sign and take two right turns at the windows to descend. You can stop, look around or reverse on any tread.

| Level | Sections | Landmarks |
| --- | --- | --- |
| B1 | Haunted basement · [Turbine hall](Turbine%20hall.png) | Vaulted passage, standing water, boilers and the night shift |
| 1 | 01 Assembly · 02 Rest area · [Mess hall](Mess%20hall.png) | Raven mural, sofa, bed under silver graffiti, radio and pantry |
| 2 | 03 Machine shop · 04 Stores · [Press room](Press%20room.png) | Lathe, vise, parts racks, freight crates and drums |
| 3 | 05 Drafting room · 06 Refuge · [Cinema](Cinema.png) | Drawing tables, blueprints, canvas shelter, stove and laundry |
| RF | Roof access · [Water tower](Water%20tower.png) · Planters | Broken skylight, ventilation plant and two folding chairs facing the skyline |

From level 3, follow the ROOF sign up the last pair of flights and walk through the open steel door. Turn left and round the corner. Follow the walkway between the fan housing and skylight to reach the lookout. Return through the same door to go down.

The original two sections on each floor connect around the end of a partition. On the roof, walk around the water tower to reach the planting beds. The area name under REC updates as you move. The factory yard beyond the windows is scenery.

## Rendering

The renderer uses a static directional light and 196,608 baked irradiance probes. The bake traces 192 directions at each point through the assembled factory and roof. It samples the sky, direct sunlight on diffuse surfaces and a second diffuse reflection. It stores six directional irradiance values per probe in [indirect.bin](assets/indirect.bin). The shaders interpolate that volume with the surface normal, then add direct shadows, screen-space contact shading and sunlit dust.

A Radiance HDR environment and a half-float render target preserve highlights until the final tone-mapping pass on supported GPUs. The image is mapped to a standard browser display. Frame resolution scales down during sustained slow rendering.

## Source

To edit the scene, serve this directory with a static web server and open [index.html](index.html) through that server. For example, run `python -m http.server 8080 --bind 127.0.0.1` here and visit [the local preview](http://127.0.0.1:8080). The source uses local ES modules and an import map. The standalone file is a bundled copy and does not pick up edits automatically.

- [main.js](src/main.js) handles camera movement, collision and controls.
- [building.js](src/building.js) assembles the floors. [stairs.js](src/stairs.js) builds the flights, landings and guardrails and calculates the walking height.
- [west.js](src/west.js) furnishes all five levels of the west wing and projects an animated film image in the cinema.
- [basement.js](src/basement.js) controls the flashlight and encounters. [gallery.js](src/gallery.js), [flood.js](src/flood.js), [boilers.js](src/boilers.js) and [visitor.js](src/visitor.js) build the basement, reflections, machinery and apparition. Its light fixtures use local attenuation and the flashlight casts live shadows.
- [roof.js](src/roof.js), [plant.js](src/plant.js) and [lookout.js](src/lookout.js) build the stair exit, skylight, vents and rooftop seating.
- [workshop.js](src/workshop.js) and [loft.js](src/loft.js) furnish the two upper floors.
- [mill.js](src/mill.js) and [yard.js](src/yard.js) build the structure and exterior.
- [shelter.js](src/shelter.js), [debris.js](src/debris.js) and [utilities.js](src/utilities.js) build the furnishings, ground detail and services.
- [light.js](src/light.js), [lens.js](src/lens.js) and [motes.js](src/motes.js) handle lighting, atmosphere and camera response.
- [sound.js](src/sound.js) loops the room tone and triggers a different footfall at each stride.

### Rebuilding the standalone file

The optional tools run from this directory. The packager uses Node.js, esbuild and FFmpeg with WebP encoding. It writes a new copy of `Mill 04.html` from the local modules and assets.

```sh
npm install --no-save esbuild@0.28.2
node tools/build.mjs
```

The existing [indirect light data](assets/indirect.bin) is ready for playback. To bake it again after changing the room geometry, run these commands with Python 3.13 and Chrome installed, then rerun the packager. The exporter uses a temporary loopback server and a headless Chrome window. If you move the sun, update its direction and intensity in both [bake.py](tools/bake.py) and [light.js](src/light.js).

```sh
python -m pip install numpy scipy embreex playwright
python tools/export.py
python tools/bake.py
```

### Checking the stair route

With Chrome and Python Playwright installed, run `python tools/test_walk.py` here to test the standalone file. The browser checks mouse steering during a run, then follows the same route at walking and running speeds. It descends to the basement, crosses the boiler room and turbine hall, visits both ends of each west wing, reverses on the first upward flight, visits every indoor section, circles the rooftop seating and returns to ground level. The test checks for blocked paths and sudden changes in height.

## Visual sources and credits

The layout is fictional. [Packard Plant photographs](https://marathonpundit.blogspot.com/2015/08/photos-part-two-detroits-abandoned.html), [Winchester factory interiors](https://nhba.yale.edu/building?id=424) and [Belgian urban exploration photography](https://www.viewfinder.be/blog/urbex-locaties-dichtbij-huis) informed the masonry, services and furniture. No reference photograph is embedded.

[Three.js](https://threejs.org/) r180 and its HDR loader are included under the [MIT license](vendor/three-LICENSE). [Poly Haven](https://polyhaven.com/license) supplies the CC0 [Industrial Sunset 02](https://polyhaven.com/a/industrial_sunset_02) environment, [worn concrete](https://polyhaven.com/a/concrete_floor_worn_02), [damaged concrete](https://polyhaven.com/a/damaged_concrete_floor_03), [cracked concrete](https://polyhaven.com/a/cracked_concrete), [concrete layers](https://polyhaven.com/a/concrete_layers_02), [gravel](https://polyhaven.com/a/gravel_concrete), [brick](https://polyhaven.com/a/broken_brick_wall), [plaster](https://polyhaven.com/a/plaster_brick_01), [painted brick](https://polyhaven.com/a/painted_worn_brick), [rusted shutter](https://polyhaven.com/a/rusted_shutter), [metal](https://polyhaven.com/a/rusty_metal_04), [wood](https://polyhaven.com/a/rough_wood) and [leather](https://polyhaven.com/a/leather_white) maps.

The graffiti walls, exterior facade and distant skyline use [seven original ImageGen textures and their prompts](Art.md). Sound generated the ambience and boot recordings. The room tone is crossfaded into a loop, and the footfalls are individually timed from the recording.
