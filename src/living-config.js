// Build-time rollback switches: no backend, URL parameters or secret APIs.
// Disable a subsystem here and rebuild. Existing free-roam journeys remain.
export const LIVING_ROADS = Object.freeze({
  traffic: true,
  police: true,
  missionChains: true,
  roadControls: true,
});
