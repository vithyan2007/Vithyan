# Nightshift — Street Circuit

A small, playable **Chrome arcade racer** with a C++17 driving simulation compiled to WebAssembly using Emscripten. Perspective-projected road graphics run in Canvas2D. No dependencies or internet are needed to play the supplied build.

## Play

1. Open **PLAY.html** with Google Chrome.
2. Choose your driver and click **Start Your Engine**, or press Enter.
3. After the countdown, **hold W or Up** to accelerate. Steer through bends and finish in the top two to unlock the next race.

If local HTML is restricted, run `python3 scripts/serve.py`, then visit http://localhost:8080 in Chrome. Windows may use `python` instead of `python3`.

| Driver | Car label | Game balance |
|---|---|---|
| Vithyan | Porsche | Highest normal top speed |
| Rahul | Mercedes | Measured, stable steering |
| Zayaan | Audi | Balanced steering and speed |
| Hisny | BMW | Fast acceleration and sharpest steering |

Cars are original stylized vector silhouettes with distinct colors and light signatures, not licensed models or accurate vehicle simulations. Brand names identify the requested pairings. All performance values are fictional game balancing. No official badges, photographs or manufacturer artwork are included.

## Controls

| Action | Key |
|---|---|
| Accelerate | W / Up |
| Brake | S / Down |
| Steer | A / D or Left / Right |
| Drift | Hold Space while steering, above low speed |
| Nitro | Hold Shift while moving on the road |
| Pause / resume | Esc |
| Sound | M / Sound button |
| Select driver | 1–4 / Left–Right in garage |
| Start / continue | Enter |

Drifting increases steering response and recharges nitro faster, at a speed cost. Release the accelerator and brake before tight turns. Off-road driving slows the car; contact with rivals reduces speed and pushes the player sideways. Sound starts muted; enable it with M for synthesized engine noise and cues. Losing focus pauses driving.

## Five races

1. Neon Harbor
2. Coastal Run
3. Midnight Pass
4. Ember Express
5. Daybreak Sprint

Each circuit is 4.8 game kilometers. The roads have different curve profiles and environments; later rivals are faster. Finish first or second to continue. Third or fourth retries the same circuit. The fifth qualifying finish ends the campaign. Three AI rivals race the other driver–car pairings. There is no sixth race.

## Files

- `PLAY.html` — complete offline build, including embedded WebAssembly.
- `src/race.cpp` — driving physics, car balancing, AI, collision, nitro and campaign logic.
- `web/index.html`, `style.css`, `app.js` — UI, keyboard bridge, original vector art, projected-road rendering and sound.
- `web/engine.js` — generated Emscripten loader with the actual WebAssembly embedded.
- `scripts/build.py`, `bundle.py`, `serve.py`, `test.py` — build, package, serve and test.
- `tests/race_tests.cpp` — deterministic regression checks.

## Compile from source

Playing does not require a compiler. Rebuilding needs Git, Python 3 and Emscripten. This build uses Emscripten 7.0.0.

macOS / Linux:

```sh
git clone https://github.com/emscripten-core/emsdk.git
cd emsdk
./emsdk install 7.0.0
./emsdk activate 7.0.0
source ./emsdk_env.sh
cd /path/to/nightshift
python3 scripts/build.py
python3 scripts/test.py
python3 scripts/serve.py
```

Windows Command Prompt:

```bat
git clone https://github.com/emscripten-core/emsdk.git
cd emsdk
emsdk.bat install 7.0.0
emsdk.bat activate 7.0.0
emsdk_env.bat
cd C:\path\to\nightshift
python scripts\build.py
python scripts\test.py
python scripts\serve.py
```

Open http://localhost:8080 in Chrome. Activate `emsdk_env` again in each new terminal before compiling. `EMXX` can override the compiler path.

After browser-only changes, run `python3 scripts/bundle.py` to refresh PLAY.html. The `SINGLE_FILE` build embeds the WASM inside engine.js, so a separate .wasm file is not required. C++ advances at 60 steps/second. JavaScript reads state and shared track samples; it does not replace the driving simulation.

## Verification and limits

- C++ regression suite compiled to WASM and passed: all four cars, acceleration/braking, steering/drift, nitro, off-road slowdown, pause, collision, retries and exactly five races.
- Actual browser-side event handlers and WASM passed a Node integration check with a lightweight DOM/canvas stand-in: selection, start, throttle, steering, pause/resume and finite draw coordinates. This is **not a visual browser test**.
- JavaScript syntax and local HTTP delivery checked. The current environment blocked launching Chrome, so the racing build has not received a visual Chrome inspection.
- Retro pseudo-3D arcade graphics, no full 3D models, realistic tire simulation, multiplayer, gamepads, touch driving or saved progress. Keyboard desktop prototype. Canvas maintains a 16:9 composition; unusual screen proportions may crop the edges.
- Sound is original synthesized audio. No copyrighted music or paid assets.

## Optional enhancements

Proper 3D cars, gamepad support, remappable keys, saved records, more traffic, replay ghosts, damage models and online races.

Compiler documentation: https://emscripten.org/docs/getting_started/downloads.html
