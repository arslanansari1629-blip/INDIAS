# Changelog

## Alpha 0.14 — Living Roads & Mission Chains

- **Phase A:** metric directed road graph derived from the fictional corridor's
  existing surface contract; lane edges, intersections, nearest-lane projection,
  controls, connected traversal and BFS routing. Ambient traffic uses pooled
  agents, five existing fictional car bodies, shared proxies, bounded detailed
  models, spatial headway queries, local yielding, signals/stops, slow shoulder
  passing, player avoidance and radius-based spawn/release. Replaces random
  town traffic and the old highway reposition pool; takeover remains available.
- **Phase B:** heat 0–5, per-infraction cooldowns, NPC collisions, pedestrian /
  wildlife contact, signed-zone speeding and restricted-base entry. Three reused
  patrol units follow graph routes, sample line of sight, search and cool down.
  Heat 3+ can place one pooled solid roadblock. HUD warning, heat count and phone /
  minimap patrol/roadblock markers. No agency brands or real police tactics.
- **Phase C:** ten linked jobs across the Jaipur / fictional Rajasthan-inspired
  route, alongside all six legacy journeys: delivery, abstract passenger,
  timed checkpoint race, explicit scenic photo, staged evade drill and fixed-wing
  cargo circuit. Locked/available/active/completed/failed states, prerequisites,
  stopped pickups, timers, retries, one-time coin rewards, visual markers and
  short synthesized cues when audio is enabled. No passenger/cargo NPC simulation.
- **Phase D:** local schema v1, unversioned-save migration, field normalization,
  bounded positions, mission/timer and heat persistence, safe spawn restoration,
  manual save/reload and explicit confirmed reset. Corrupt/blocked storage does
  not crash play; unknown schema versions are read-only until explicitly reset.
  Checkpoint/completion and periodic/pagehide autosaves; no backend or cloud save.
- **Phase E:** mobile/touch board and recovery panel, instanced road signs/signals,
  build-time rollback flags, new unit/browser/performance coverage and an honest
  measured performance report in `docs/PERFORMANCE_ALPHA_014.md`.

### Alpha honesty

The 50 km × 3 km world is still a fictional composite; eight bundled real-road
maps remain separate and do **not** get synthetic road-graph traffic. No real-brand
vehicle, photoreal asset, API, key, multiplayer, server or account was added.
Traffic is not a rigid-body traffic-law simulation: coarse turns, local headway,
stop timers and shoulder passes can queue awkwardly. Police use road BFS, sampled
LOS and abstract capture/cooldown rules, not realistic tactics. Offroad/airborne
players are harder to pursue. One heat level cools every 25 seconds unseen and
without a fresh offense; losing five levels takes longer. Audio is opt-in and
photos are an abstract objective cue, not an exported photo album. Targets are
budgets, not guaranteed 60 FPS or zero lag on a physical phone. Existing Three.js
bundle-size warning remains nonfatal. No live deployment was performed.

## Alpha 0.13

Authored skyline, schools, villa, forests, wildlife park and restricted base;
twelve aircraft including fighter-style jets; five road-car bodies; animated
monkeys/dogs; 200-health HUD and coin icon. See README historical release section.

## Alpha 0.12

Landscape character atelier, detailed studio-only Veer rig, six poses, lighting
choices and touch rotation/pinch. See README historical release section.
