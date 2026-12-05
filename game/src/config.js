// Astra Survey: tunables, the star map and the bodies worth reaching.
// Every number here is a design choice, not a copy of another game's.
export const WORLD_W = 3600;
export const WORLD_H = 2600;
export const STEP = 1 / 60;

export const FUEL_MAX = 100;
export const HULL_MAX = 100;
export const THRUST = 260; // px/s^2 while a thruster key is held
export const DRAG = 0.12; // gentle space drag so the ship settles
export const SCAN_RANGE = 190; // px from a body's edge to scan it
export const SCAN_TIME = 1.1; // seconds a scan takes to complete
export const MISSION_SECONDS = 420; // 7 minutes of mission time
export const START_FUEL = 100;

export const BEST_KEY = 'astra-survey-best';

// The Veridian Reach: one home station and ten places worth reaching.
// kind: 'station' | 'planet' | 'belt' | 'anomaly'. resource is what a scan banks.
export const BODIES = [
  { id: 'meridian', name: 'Meridian Station', kind: 'station', x: 1800, y: 1300, r: 46, color: '#8fd3ff', resource: 'Fuel', amount: 0, blurb: 'Home berth. Dock here to refuel and repair the hull.' },
  { id: 'aurelia', name: 'Aurelia', kind: 'planet', x: 640, y: 520, r: 74, color: '#e8a34c', resource: 'Titanium', amount: 42, blurb: 'Dune seas and rust-red mesas. Titanium veins run under the sand.' },
  { id: 'thalassa', name: 'Thalassa', kind: 'planet', x: 2980, y: 620, r: 88, color: '#3f8fd2', resource: 'Water Ice', amount: 55, blurb: 'A world ocean under thin cloud. Icebergs the size of cities.' },
  { id: 'vireo', name: 'Vireo', kind: 'planet', x: 520, y: 2140, r: 66, color: '#5fbf6a', resource: 'Bio Samples', amount: 38, blurb: 'Canopy forests breathe in the dark. Spore readings off the chart.' },
  { id: 'kestrel', name: 'Kestrel', kind: 'planet', x: 3120, y: 2080, r: 60, color: '#bcd8e8', resource: 'Water Ice', amount: 31, blurb: 'Glacier fields under aurora light. Quiet, cold, rich.' },
  { id: 'pyra', name: 'Pyra', kind: 'planet', x: 1450, y: 420, r: 58, color: '#e05a3a', resource: 'Helium-3', amount: 47, blurb: 'Volcanoes vent helium-3. Land softly or not at all.' },
  { id: 'nocturne', name: 'Nocturne', kind: 'planet', x: 2350, y: 1980, r: 52, color: '#7a6fb8', resource: 'Xenocrystals', amount: 64, blurb: 'A tidally locked dark side that glitters. Crystals grow like teeth.' },
  { id: 'halcyon', name: 'Halcyon', kind: 'planet', x: 2050, y: 900, r: 118, color: '#d8b25e', resource: 'Helium-3', amount: 58, blurb: 'A banded gas giant with a storm eye. Skim the rings, mind the pull.' },
  { id: 'shattered', name: 'The Shattered Belt', kind: 'belt', x: 1100, y: 1450, r: 150, color: '#9a938a', resource: 'Titanium', amount: 29, blurb: 'A broken moon, still falling. Salvage drifts between the rocks.' },
  { id: 'whisper', name: 'The Whisper Signal', kind: 'anomaly', x: 2650, y: 1350, r: 40, color: '#e8e6ff', resource: 'Data Cores', amount: 70, blurb: 'A repeating signal from nothing at all. It answers back in prime numbers.' },
  { id: 'cinder', name: 'Cinder Hollow', kind: 'planet', x: 820, y: 1050, r: 48, color: '#c96f4a', resource: 'Helium-3', amount: 36, blurb: 'A scorched crater world still warm to the touch. Helium-3 pools in the ash fields.' },
];

// Salvage drifting in open space comes in two kinds: fuel pods (fuel +
// credits) and hull patch kits (hull plating + a small finder credit), so a
// banged-up surveyor has a reason to detour between dockings.
export const SALVAGE_COUNT = 14;
export const SALVAGE_HULL_KITS = 4; // of SALVAGE_COUNT, how many are patch kits
export const SALVAGE_POD_FUEL = 8;
export const SALVAGE_POD_CREDITS = 6;
export const SALVAGE_KIT_HULL = 18;
export const SALVAGE_KIT_CREDITS = 3;

export const RESOURCE_VALUE = {
  'Titanium': 3,
  'Water Ice': 2,
  'Helium-3': 5,
  'Bio Samples': 4,
  'Xenocrystals': 6,
  'Data Cores': 8,
  'Fuel': 0,
};

export function creditsFor(resource, amount) {
  return (RESOURCE_VALUE[resource] ?? 1) * amount;
}
