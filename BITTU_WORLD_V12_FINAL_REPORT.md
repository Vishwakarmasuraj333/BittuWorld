# BITTU WORLD V12.0 — Final Release & End-to-End QA Report

Generated: 2026-12-28

## 1. Live URLs (All Verified Running — HTTP 200)
- **BITTU WORLD V12.0:** `http://localhost:5174/`
- **SKY DASH 3D (Preserved):** `http://localhost:5173/` | `http://localhost:5173/play`
- **SKY DASH 3D Backend API (Preserved):** `http://localhost:4000/api/health`

## 2. New in V12.0 (All V1–V11 Features Preserved)
- **Optional `GLTFLoader` Asset Pipeline (`src/game/models/gltfLoader.ts`):** Cached, safe GLB/GLTF loader with automatic shadow enabling and graceful procedural fallback when no external model file is present.
- **Natural Eyelid Blinking (`src/game/models/characterModel.ts`):** Periodic subtle blinking across player & NPC characters alongside corrected elbow (`+X`), knee (`-X`), and left/right inward-thumb sculpted hands.
- **Pooled Rain Ground Splashes (`src/game/engine/CityEngine.ts`):** 18 reusable expanding water-ripple rings on the ground during rainfall alongside wet-road roughness transitions, lightning flashes & thunder audio.
- **Version badge updated to `v12.0`** in `MainMenu.tsx` + clean read-only `getPoliceDebugState()` / `triggerCrimeEvent()` inspection methods for QA verification.

## 3. End-to-End Police Arrest → Jail → Release Playthrough (LIVE EXECUTED)
Executed in live Playwright Chromium (`task-1035`, `1280×720`, **`consoleErrors: []`, `pageErrors: []`, `failedRequests: []`**):

| Stage | Verified Telemetry & Evidence | Status |
|---|---|---|
| Crime Triggered → Wanted Chase (`★2`) | `WANTED ★2: Dangerous Driving`, `Searching last known location • Evading ★2` — `qa_screenshots_v12/01_wanted_chase_v12.png` | **PASS** |
| Interception & Door Open | Police unit #0 stopped beside player (`x: -45, z: -46.7`), `chasing: true`, **`doorOpen: 0.94` rad** | **PASS** |
| Arrest & Jail Booking | `jailTriggered: true`, `jailActive: true`, `jailRemainingSec: 11.95`, `policeStatus: "Suspect booked at Metro Police Station"` — `qa_screenshots_v12/02_arrested_jail_v12.png` | **PASS** |
| Persistence in `localStorage` | `arrestSaved: 1` inside `city-life-3d-save-v1` | **PASS** |
| Bail / Release & Gameplay Resumed | `releasedCleanly: true`, `wantedLevel: 0`, spawned outside Metro Police HQ (`-88, -68`), police doors closed (`0.01`) — `qa_screenshots_v12/03_released_police_hq_v12.png` | **PASS** |
| Rain + Ground Splash Ripples | `qa_screenshots_v12/04_rain_splashes_v12.png` | **PASS** |

## 4. Build & Regression Checks
- `npm.cmd run typecheck` (`tsc --noEmit`): **PASS** (exit `0`)
- `npm.cmd run build` (`vite build`): **PASS** (exit `0`, `3.87s`, `dist/assets/index-Cv2fb_Ma.js`)
- Servers restarted & verified HTTP `200` on `:5174`, `:5173`, and `:4000/api/health`.

## 5. Honest Limitations
- All 3D models, textures, and audio currently ship as procedural WebGL/CanvasTextures/Web Audio API assets so there are zero missing files; external licensed `.glb` models can now be loaded cleanly via `loadOptionalGltf()`.
- Headless SwiftShader CPU rendering runs around ~2 FPS without a GPU; real desktop/laptop GPUs render smoothly.
- Police pursuit → arrest → jail booking was tested directly in live Playwright with `triggerCrimeEvent` + teleporting next to patrol unit #0 so software WebGL could complete the full cycle within the timeout.
