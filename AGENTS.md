# AGENTS.md

## Project overview
- This repository is a static browser calculator app.
- Core files:
- `index.html`: UI structure and script includes.
- `style.css`: layout, keypad grid, and responsive styling.
- `app.js`: calculator state, expression evaluation (`decimal.js`), history, keyboard support, and speech synthesis.

## Kid features (js/)
- `number-facts.js`: pure number analysis (prime, square, triangle, place value, counting time). BigInt, no DOM.
- `number-show.js`: the "See it!" full-screen narrated Number Show. Scenes are data (`buildScenes`), then rendered.
- `missions.js` (pure definitions and checks) and `mission-control.js` (the mission strip UI, stars and ranks).
- `sound.js` (Web Audio synth, no audio files) and `confetti.js` (canvas bursts, off under reduced motion).
- `block-tower.js`: live picture on the display. 1 to 99 shows ten-sticks and cubes; 100 and up shows the digit count and size name ("tens of millions"). Off when Fun Mode is off.
- `main.js` `fitResultFont` shrinks the answer font for long numbers so they keep every digit before falling back to "e" notation.
- Everything works offline. New modules must start safely when page elements are missing (the Node harness uses a thin fake DOM).

## Run and validate
- Open `index.html` in a browser for manual testing.
- If you need a local server, use: `python3 -m http.server` from repo root.
- Run every check: `for f in scripts/*.js; do node "$f" || echo "FAILED $f"; done`.
- `scripts/validate-number-show.js` covers number facts, every mission's intended solution, and narration wording.

## Manual test checklist
- Arithmetic precedence: `2 + 3 * 4 = 14`.
- Decimal input: `0.1 + 0.2` should evaluate with Decimal precision.
- Scientific input: positive/negative exponents through keypad and keyboard.
- History restore should repopulate current input with prior result.
- Voice settings should persist across page reloads.
- Voice panel open/close behavior should work with outside clicks.

## Coding conventions
- Keep dependencies minimal; prefer plain JS and browser APIs.
- Preserve `Decimal` arithmetic for evaluation to avoid floating-point regressions.
- Keep display formatting logic separate from numeric evaluation.
- For UI changes, update both desktop and mobile behavior.
- Avoid introducing build tooling unless explicitly requested.

## Change guidance
- For calculator logic updates, test both keypad clicks and keyboard paths.
- For speech features, gracefully handle missing voices or unavailable speech APIs.
- For settings persistence, validate `localStorage` read/write edge cases (`0`, empty, missing keys).

## Non-goals
- Do not add frameworks or bundlers for routine fixes.
- Do not refactor large sections unless required for a clear bug fix or requested feature.
