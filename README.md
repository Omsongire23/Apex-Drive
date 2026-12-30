# Apex Drive

Explore 28 km of connected roads in this single-player 3D driving game. Start on Sunset Coast, take the waterfront road to Azure Bay, or head inland to Summit Pass. Drive at your own pace or race the clock on three routes.

## Start driving

1. Open the downloaded `index.html` in a browser that supports WebGL 2. If you have the project folder, open `dist/index.html`.
2. Hold **W** or the **up arrow** to accelerate. On a touchscreen, hold the up arrow on the right and steer with the arrows on the left.
3. Press **M** or tap the minimap to fast travel or start a time trial.

The built HTML file contains the game, scenery and fonts. You can play offline without installing anything. Sound starts muted. Tap the speaker icon or press **V** to hear the engine and tires.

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
| Reset on the nearest road | R | Pause → Reset car |
| Open the world map | M | Tap the minimap |
| Pause or resume | Esc or P | Pause icon or Resume drive |

The blue bar below the speedometer shows how much boost you have left. Release boost to let it recharge. Open **Settings** with the gear icon to change the car paint, camera, speed units or graphics.

## World map and time trials

Fast travel takes you to Sunset Coast, Azure Bay, North Bluffs, Summit Pass, Windmill Valley or Palm Beach. Choosing a destination ends any active trial.

| Route | Distance | Gates |
| --- | ---: | ---: |
| Coastal Sprint | 1.15 km | 8 |
| Ridge Run | 2.34 km | 17 |
| Valley Rush | 1.17 km | 9 |

Select a trial on the world map. The clock starts when the car moves. Follow the cyan route on the minimap and drive through the yellow gates in order. If you miss one, turn back toward the yellow marker. After the last gate, choose **Run again** to try for a faster time.

The game saves personal bests and settings in the current browser when local storage is available. Changing browsers, clearing site data or moving the HTML file may make saved records unavailable.

## Graphics and troubleshooting

Start with **Auto**. To check how smoothly the game runs on your device, turn on **Settings → Frame rate counter** and watch the reading while driving. The game draws fewer frames when parked to save resources.

| Graphics mode | What it does |
| --- | --- |
| Auto | Adjusts resolution, shadows and viewing distance as performance changes. |
| Performance | Reduces resolution and distant detail and turns off directional shadows. |
| High | Uses the highest resolution and detail limits. |

- **Choppy driving** — Select Performance, close other graphics-heavy tabs and confirm that hardware acceleration is enabled. Frame rates depend on your device and browser.
- **WebGL 2 error** — Update your browser, enable hardware acceleration and restart the browser. The game requires WebGL 2.
- **Car stuck off the road** — Press R or choose **Pause → Reset car**.

## Run from source

For development, use Node.js 22.12 or newer and npm. In the project folder, run the following commands.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. In a second terminal, use these commands to test or package the game.

| Command | Result |
| --- | --- |
| `npm test` | Runs checks for driving physics, boost, travel points, road elevations and trial gates. |
| `npm run build` | Creates the standalone file at `dist/index.html`. |
| `npm run test:browser` | Rebuilds the game, tests keyboard and touch controls in headless Chromium and saves screenshots in `test-results/`. |

The browser test uses `/usr/bin/chromium` by default. Set `CHROME_PATH` to point to another Chromium executable.

### How the game handles performance

The simulation runs in fixed steps of 1/120 second. It caps elapsed time per frame at 125 ms to prevent large jumps after a stall. If rendering drops below eight frames per second, the simulation can slow down. The renderer reuses scenery geometry, reduces detail with distance and caches reflections and shadows.

### Credits

The game uses Three.js under the MIT License and the Barlow font family under the SIL Open Font License. Both license texts are embedded in the built HTML file.
