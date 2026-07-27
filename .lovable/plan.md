# ReliefCore — UI-Only Prototype Plan

A high-fidelity, UI-only frontend for an Emergency Operations Center–style disaster response platform. All "AI", "sensors", "field radios", and "backend" are simulated in the browser with mock data + timers. Architecture stays modular so real APIs can drop in later.

## Design direction

- **Aesthetic**: dark command-center theme (charcoal/navy), dense but readable, professional — not SaaS marketing, not neon-futurism.
- **Palette (semantic tokens in `src/styles.css`)**: bg deep navy, panels slightly lighter, cool-blue primary, purple = AI/intelligence, plus operational states green/amber/orange/red/blue/gray. All defined as `oklch` tokens; no hardcoded colors in components.
- **Typography**: Inter (UI) + JetBrains Mono (IDs, timestamps, telemetry).
- **Components**: shadcn/ui customized via variants — KPI card, incident card, AI recommendation card with confidence bar, priority badge, status pill, mission progress, event feed item, timeline entry, drawer, chart wrappers.
- **Map**: custom SVG "GIS-style" city map (zones, roads, rivers, coastline) with animated markers — deliberately not a third-party tile map so it never renders blank. Reusable `<TacticalMap>` with layer toggles.

## Simulation engine (the core of the demo)

A single global store (Zustand) `useSimulationStore` holding:
- clock, speed (1/2/5/10x), play/pause
- disaster scenario + parameters (rainfall, river level, wind, etc.)
- zones, hospitals, shelters, infrastructure, resources, incidents, missions, events, alerts, AI decisions, audit log

A `SimulationEngine` React provider runs a tick every `1000 / speed` ms and:
- advances the disaster model (rainfall → river level → flood depth per zone)
- emits ~1 new intelligence event per ~10 sim-seconds from varied sources
- correlates events into incidents (by zone + type + time window)
- recomputes priority score per zone from the 7 documented factors, records delta + reason
- updates hospital load, shelter occupancy, infrastructure status
- generates AI recommendations when priority crosses thresholds, with explainability payload (factors, confidence, evidence, alternatives)
- writes to the audit log on every state change

Cascade rules are explicit (rainfall↑ → river↑ → Zone 7 flood↑ → SOS↑ → road R-17 closes → ambulance ETA↑ → hospital H-03 load↑ → priority↑ → new AI reco). Same store powers every screen so numbers stay consistent everywhere.

Realistic Indian mock data seeded from `src/data/*`: zones (Riverside, Coastal Belt, Old City, Low-Lying Residential…), hospitals, shelters, rescue teams R-##, ambulances A-##, boats B-##, bridges B-##, roads R-##.

## Route architecture (TanStack Start)

Root layout = fixed top bar + collapsible left sidebar + `<Outlet />`. Simulation provider mounted at root so state persists across nav.

```
/                         Landing (Enter Command Center / Launch Simulation)
/command                  Command Center dashboard
/twin                     Digital Twin lab + wizard
/twin/live                Live simulation control (fullscreen map + clock)
/map                      Live Disaster Map (fullscreen)
/feed                     Intelligence Feed + pipeline visualization
/incidents                Incident table + detail drawer
/priority                 Dynamic Priority Matrix
/ai                       AI Decision Center (recos, history, explainability)
/allocation               Resource Allocation
/coordination             Response Coordination (stakeholder notifications)
/missions                 Missions list + /missions/$id Mission Control
/resources                Resource inventory
/hospitals                Hospital monitoring
/shelters                 Shelter management
/infrastructure           Infrastructure monitoring
/communications           Communication center
/analytics                Analytics dashboard
/replay                   Simulation replay
/audit                    Audit logs
/admin                    Administration
/settings                 Settings
/flow                     "Operational Flow" architecture explainer
```

The demo-story scenario (Severe Urban Flood, Zone 7) is pre-seeded so `/command` opens already populated and evolves live.

## Delivery phases

Given the scale, build in phases inside this same task so early screens work while later ones come online. Each phase ends with a working preview.

1. **Foundation**: design tokens, layout shell (top bar, sidebar), landing page, mock data files, Zustand store skeleton, tick engine, `<TacticalMap>` SVG component, shared UI primitives (KPI, StatusPill, PriorityBadge, ConfidenceBar, EventCard, AIRecoCard, Timeline).
2. **Core operational screens**: Command Center, Live Map, Intelligence Feed + pipeline, Incidents (+ detail drawer), Priority Matrix, AI Decision Center with explainability + approve/modify/reject, Alerts + toasts.
3. **Response lifecycle**: Resource Allocation, Response Coordination, Missions + Mission Control, Field Update simulator that feeds back into the store and triggers AI reassessment (visible loop).
4. **Assets & monitoring**: Hospitals, Shelters, Infrastructure, Resources inventory, Communications.
5. **Digital Twin & replay**: Twin wizard + Live Twin control, Simulation Replay with scrubber, Post-Disaster Analysis report.
6. **Admin surface & polish**: Analytics dashboard (Recharts), Audit Logs, Administration, Settings, Operational Flow explainer, global command search, breadcrumbs, empty/loading/error states, responsive tightening, head() metadata per route.

## Technical notes

- TanStack Start + TanStack Router file-based routes; `__root.tsx` hosts the shell and `SimulationProvider`.
- shadcn/ui + Tailwind v4 tokens via `@theme inline`; no hardcoded colors in JSX.
- Recharts for analytics; Lucide for icons; Zustand for global sim state; date-fns for time formatting.
- All ticking uses `setInterval` cleared on unmount; speed changes just adjust interval.
- Map is a hand-drawn SVG of a fictional coastal Indian city with named zones; markers are absolutely positioned via zone coords in mock data — guaranteed to render.
- No backend, no auth, no Cloud enablement.

## Out of scope (explicit)

Real maps/tiles, real auth, real AI, real WebSockets, real SMS/WhatsApp, real IoT — all simulated in-browser per the brief.
