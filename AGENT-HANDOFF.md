# AEGIS handoff — recent update regression fixes

## Context

- Working checkout: `https://github.com/theshinyboi/aegis.git`, branch `main`.
- Base commit reviewed: `8dc5391` (Dec 25, 2026; Marvel Rivals / House Party / Prehensile / boss update).
- The repo's documented runtime is Node 24. This machine used Node 26.15.1.
- Dependencies were installed from the lockfile with `npm ci --ignore-scripts --include=dev --no-audit --no-fund`.

## Fixes in this handoff

- `src/main.js`: avoid applying a boss area hit twice when an attack also destroys world geometry; route non-destructive area damage to active Invasion relays/units and Meridian deck-fight targets; count House Party incident KOs for Rivals Overdrive extension; prevent Rivals `R` (manual reload) from falling through to a flight reset when reload is unavailable (`Shift+R` remains reset).
- `src/prehensile.js`: scale Tony's wall sweep to the current movement step so a long frame cannot tunnel through a wall; dispose temporary suit-up geometry/materials when the pieces are cleared.
- `src/bosses.js`: dispose a boss rig's unique geometry/materials when it is cleared or replaced.
- `src/jarvis-voice.js`: clear outstanding emergency beacons when leaving free roam so they cannot trigger a boss in another activity.
- `test/stark-expansion.mjs`: cover resource disposal, long-frame collision, and alert cancellation.
- `test/feature-regressions.mjs`: browser integration coverage for duplicate boss damage, Invasion relay area damage, and Rivals reload-key behavior.
- `scripts/test.mjs`: include the feature-regression test in the browser suite.

## Verification

Passed on Node 26.15.1 / Playwright Chromium via the installed Edge executable:

- `npm test` — 45 checks passed.
- `npm run test:browser` — 6 checks passed, including offline release and the new feature integration regression.
- `npm run check` — passed; 557 tracked files and 45 model hashes checked.
- Browser release test reported no external requests or page errors.
- `git diff --check` passed.

The full generated game is about 19.4 MiB. Build, diagnostics, and browser artifacts are generated/ignored locally.

## Remaining caveats

This is a targeted regression pass, not exhaustive manual QA of all 37 suits, encounters, input devices, browsers, and hardware. Re-run the suites under the documented Node 24 runtime before release. Dependency audit was not run (`npm ci` used `--no-audit`). Review the Marvel/trademark licensing separately; AEGIS's license does not grant third-party character or trademark rights.
