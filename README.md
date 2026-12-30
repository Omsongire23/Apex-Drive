# Apex Drive

Explore 28 km of island roads in a single-player 3D driving game. Cruise the coast in traffic, race the clock through Summit Pass, or try to earn all 36 stars.

**[Download the game (ZIP)](https://github.com/Omsongire23/Apex-Drive/archive/refs/heads/main.zip)** · [Controls](#controls) · [Events and medals](#events-and-medals) · [Run from source](#run-from-source)

![A yellow Vela GT on the Sunset Coast highway, with the bay and city skyline ahead](docs/sunset-coast.png)

## Play offline

1. Download and extract the ZIP, then open the **top-level [`index.html`](index.html)** in a browser with WebGL 2 and hardware acceleration. Everything needed to play is in that one file.
2. Hold **W** or **↑** to accelerate. On a touchscreen, hold the right-hand up arrow and steer with the left-hand controls.
3. Press **V** or tap the speaker for engine and road sounds. The game starts muted.

For a first challenge, open **Events → Speed traps → Bay Boulevard** and select **Start event**. Hold the accelerator and boost on the straight approach. Reach **240 km/h** at the blue camera to earn gold and unlock Lime paint.

## What's new in 1.1

- Choose between three cars in a rotating 3D garage and save a different paint color for each.
- Follow a route on the minimap across six districts, with optional traffic in free roam.
- Enter six time trials and six speed traps. Track personal bests, medals and paint unlocks in your browser.
- Drive at sunset, in daylight or at twilight with keyboard, touch or standard gamepad controls.

## Controls

| Action | Keyboard or mouse | Touchscreen |
| --- | --- | --- |
| Accelerate | W or ↑ | Hold ↑ |
| Brake, then reverse | Hold S or ↓ | Hold ↓ |
| Steer | A and D or ← and → | Hold ← or → |
| Drift | Hold Space while steering | Hold Drift while steering |
| Boost | Hold Shift while accelerating | Hold Boost while accelerating |
| Look around | Drag the view | Swipe the view |
| Change camera | C | Camera icon |
| Toggle sound | V | Speaker icon |
| Recover car | R | Pause → Reset car or Recover at gate |
| World map | M | Minimap |
| Events | T | Flag icon |
| Garage | G | Car icon |
| Pause or resume | Esc or P | Pause icon or Resume drive |

The blue bar below the speedometer shows your boost charge. Release boost to let it recharge. The camera cycles between chase, high and hood views.

### Standard gamepads

In browsers that support the standard Gamepad API, connect your controller and press a button to activate it. Button labels below follow the Xbox layout.

| Action | Control |
| --- | --- |
| Steering | Left stick |
| Accelerate / brake | RT / LT |
| Boost / drift | A / B |
| Reset / camera | X / Y |
| Events / garage | LB / RB |
| Map / pause | View / Menu |
| Navigate menus | D-pad or left stick, A to select, B to close |

## Garage

All three cars are available from the start. Drag the preview to rotate it, choose a paint color, then select **Drive**. Each car remembers its paint. End your current event before changing cars.

| Car | Handling | Speed cap | Boost cap |
| --- | --- | ---: | ---: |
| Vela GT | Balanced sport coupe | 216 km/h | 284 km/h |
| Falcon 72 | Quick launch and a loose rear for drifting | 202 km/h | 270 km/h |
| Ion R | High grip and powerful boost | 260 km/h | 324 km/h |

## Explore the island

Tap the map to place a destination on the nearest road. Select **Start route** and follow the blue line. The route recalculates when you take a different turn. To remove it, reopen the map and choose **Clear route**.

Fast travel takes you directly to Sunset Coast, Azure Bay, North Bluffs, Summit Pass, Windmill Valley or Palm Beach. Starting a route or fast travelling ends any current event. You can switch traffic off in **Settings**.

## Events and medals

During a time trial, the clock starts when the car moves. Cross every yellow gate in sequence. If you miss one, follow the direction arrow back or press **R** to return to the last gate. Recovering keeps the clock running. **Pause → Restart event** gives you a fresh attempt.

| Time trial | Distance | Gates | Gold time |
| --- | ---: | ---: | ---: |
| Coastal Sprint | 1.15 km | 8 | 0:38 |
| Ridge Run | 2.34 km | 17 | 1:22 |
| Valley Rush | 1.17 km | 9 | 0:42 |
| Summit Descent | 2.34 km | 17 | 1:31 |
| Southbound | 1.94 km | 14 | 1:10 |
| Island Circuit | 8.56 km | 62 | 4:45 |

Blue cameras record your speed in either direction during free roam. Start a speed trap from **Events** for a dedicated approach. Events launched from the menu run without traffic.

| Speed trap | Gold speed |
| --- | ---: |
| Bay Boulevard | 240 km/h |
| Palm Express | 195 km/h |
| Harbor Lights | 260 km/h |
| East Pass | 180 km/h |
| Wind Farm | 200 km/h |
| Highland Mile | 195 km/h |

Each event awards up to three stars for your best result. Bronze earns one, silver earns two and gold earns three. You unlock Lime at 3 stars, Rose at 8, Glacier at 16, Copper at 26 and Champagne at 36. Open **Pause → Driver stats** for distance, drift distance, top speed and medal progress.

The game saves records, paint choices, vehicle selection and settings in local browser storage when available. Clearing browser data, opening the file in another browser or moving it to another location can make earlier saves unavailable.

## Graphics and troubleshooting

Use **Settings** to choose sunset, day or twilight lighting, select speed units and show the frame rate counter. Check the counter while driving because rendering slows or stops when parked. Fullscreen is available in supported browsers.

| Graphics mode | What it does |
| --- | --- |
| Auto | Adjusts resolution, shadows and viewing distance based on sustained frame times. |
| Performance | Uses lower resolution, less distant detail and no directional shadows. |
| High | Keeps the highest resolution and detail limits. |

- **Choppy driving** — Choose Performance, enable hardware acceleration and close other graphics-heavy tabs. Frame rate depends on your device, browser and power settings.
- **WebGL 2 error** — Update your browser, enable hardware acceleration and restart it. If your device lacks WebGL 2, use another device.
- **Stuck off the road** — Press R or use the recovery option in Pause.
- **File opens as text** — Save the file with the .html extension and open it in the browser. If your phone only opens a file viewer, try opening the game in a desktop browser.
- **No audio** — Enable the speaker icon, check the tab's mute setting and turn up the device volume.

## Run from source

The playable [`index.html`](index.html) at the repository root is a standalone build. The editable Three.js project, Vite configuration and tests are in [`source/`](source/).

With Node.js 22.12 or newer and npm installed, run the following from a terminal.

```sh
git clone https://github.com/Omsongire23/Apex-Drive.git
cd Apex-Drive/source
npm ci
npm run dev
```

Open the local URL printed by Vite. Run these commands from the `source/` directory in a second terminal.

| Command | Result |
| --- | --- |
| `npm test` | Tests handling, controls, traffic, navigation, events, scoring and saved progress. |
| `npm run build` | Bundles the game and fonts into `dist/index.html`. |
| `npm run test:browser` | Rebuilds the game, checks keyboard and touch controls, finishes a speed challenge and verifies that progress survives a reload. |

The browser test uses headless Chromium at `/usr/bin/chromium` by default. Set `CHROME_PATH` to use another Chromium executable. Screenshots go to `source/test-results/`.

After testing a new build, copy `source/dist/index.html` to the repository root as `index.html` so the download contains the updated game.

### Performance notes

The simulation uses fixed steps of 1/120 second. It caps elapsed time at 125 ms per frame to avoid jumps after a stall. Below eight rendered frames per second the simulation can slow down. The renderer batches static scenery and traffic, reduces detail at a distance, caches shadows and reflections and reuses buffers for smoke and skid marks.

### Credits

Apex Drive uses Three.js under the MIT License and the Barlow font family under the SIL Open Font License. The standalone HTML includes both license texts.
