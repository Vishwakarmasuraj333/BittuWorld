# BITTU WORLD — 3D Open World City Simulator

**Your City. Your Rules. Your World.**

A responsive, installable (PWA) 3D coastal open-world driving & exploration game built with **Three.js**, **React**, **TypeScript**, **Tailwind CSS**, and **Web Audio API**. Playable smoothly on **Desktop, Laptop, Tablet & Mobile**!

---

## Highlights

- **Living Coastal Open World:** Sunset Boulevard, Central Park Sakura Blossom Grove, Illuminated Evergreen Holiday Pines, Golden Maples, Shade Oaks, swaying Coconut Palms, Beach Club, Metro Police HQ, Countryside Hills & Industrial Dockyard.
- **Dynamic Sky, Weather & Natural Phenomena:**
  - Separate 1-click **Time Mode** (`Day` / `Sunset` / `Night`) and **Weather / Mausam** (`Sunny` / `Cloudy` / `Rain` / `Fog`) on both the Main Menu and Interactive World Map.
  - True polar **ROYGBIV Double Rainbow** arcing over the coastal sky during Day, Sunset, Cloudy & post-rain skies.
  - Animated **Emerald-Cyan Aurora Borealis** + Moon + starfield at Night.
  - Drifting **pink sakura petals**, falling rain with pooled ground splash rings, wet road sheen, and dynamic ocean waves.
- **25 Drivable Vehicles + Flyable Sky Chopper:**
  - Supercars, luxury sedans, SUVs, **open-top `Trail Jeep 4x4`**, **full-length `Metro Bus 42`**, cargo truck, police cruisers, taxi, 7 superbikes/scooters, plus the flyable **Sky Chopper** at Sunset Beach Helipad.
  - Real **seated human riders** on bikes & inside cars/jeep/bus.
  - **Solid vehicle-to-vehicle anti-clipping physics** (no passing through parked cars, intersections, or police cruisers).
  - Glowing overhead color-coded locator markers above every parked vehicle + clickable **`[E]` Get In / Get On / Get Out / Get Off** prompts.
  - 3D drag-to-rotate Showroom turntable with custom paint colors & Glossy / Metallic / Matte finishes.
- **Smart Traffic, Sidewalk Pedestrians & Police AI:**
  - Pedestrians stop safely at road crossings when cross-traffic is green or cars approach.
  - AI traffic obeys red signals and maintains proper lane spacing.
  - 0–5 Wanted Star system, pursuit cruisers, line-of-sight search, arrest & jail booking with fine/bail release.
- **Social Beach Club & Interactive World Map:**
  - 16 unique adult (21+) social NPCs with consensual conversation choices & saved relationships.
  - Selectable World Map locations with instant **TRAVEL HERE** teleport and GPS waypoints.

---

## Controls

### Desktop (Keyboard & Mouse)
- **WASD / Arrow Keys:** Move / Drive / Fly
- **Shift:** Sprint
- **Space:** Jump / Handbrake / Heli Ascend
- **Ctrl:** Heli Descend
- **E:** Get In / Get Out / Ride / Fly / Talk
- **F:** Auto Garage / Refuel & Repair
- **C:** Switch Camera (`Chase` / `Wide` / `Hood` / `Cockpit` / `Orbit`)
- **V:** Look Back | **L:** Headlights | **H:** Horn | **M:** World Map | **Esc:** Pause

### Mobile & Tablet (Auto Touch Controls + Installable App)
- Touch controls automatically appear on mobile/touch screens: **◀ / ▶**, **GAS / BRK**, **JUMP**, **CAM**, and **GET IN / OUT**!
- Install straight to your Home Screen via the **Install App** button (or browser menu → *Add to Home Screen*).

---

## Run Locally

```bash
npm install
npm run dev
```

### Typecheck & Production Build

```bash
npm run typecheck
npm run build
npm run preview
```

---

## Tech Stack
- Three.js (GLSL custom sky, aurora, double rainbow & ocean shaders, PBR materials, UnrealBloomPass, PMREM IBL)
- React 18 + TypeScript + Vite
- Zustand (persisted `localStorage` saves)
- Tailwind CSS + Lucide Icons
- PWA (`manifest.webmanifest` + Service Worker)
