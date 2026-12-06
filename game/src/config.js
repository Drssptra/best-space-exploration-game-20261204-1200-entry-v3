// Void Cartographer — tuning, the three star systems, and every named place.
// All balance numbers live here so world.js and render.js stay readable.

export const VIEW = { width: 1280, height: 800 };
export const WORLD = { width: 3400, height: 2300 };
export const STEP = 1 / 60;
export const SOL_SECONDS = 55;          // one mission day of real play
export const MISSION_SOLS = 14;         // chart everything and be home by then
export const SCAN_RADIUS = 210;         // how close a scan can start
export const DOCK_RADIUS = 150;
export const GATE_RADIUS = 130;
export const HARVEST_RADIUS = 120;

export const SHIP = {
  accel: 380,
  maxSpeed: 300,
  radius: 15,
  thrustBurn: 3.6,     // fuel per second of full thrust
  boostBurn: 8.5,
  oxygenDrain: 0.55,   // per second, always ticking
  turnRate: 6.5,
};

export const UPGRADES = [
  { id: 'engine',  name: 'Ion Engine',     key: '1', base: 180, blurb: '+18% thrust & top speed' },
  { id: 'scanner', name: 'Deep Scanner',   key: '2', base: 160, blurb: '+35% scan range, faster scans' },
  { id: 'cargo',   name: 'Cargo Lattice',  key: '3', base: 140, blurb: '+14 cargo hold' },
  { id: 'plating', name: 'Aegis Plating',  key: '4', base: 200, blurb: '+25 max hull, less damage' },
];

// Three systems joined by warp gates. Each has a star, three named worlds to
// chart, a station to dock at, and its own hazard flavour. Positions are in
// world units; the camera shows roughly 1280x800 of them at a time.
export const SYSTEMS = [
  {
    id: 'far-belt', name: 'THE FAR BELT', star: 'Aurelia', starColor: '#ffd27a',
    starX: 1700, starY: 1150, starR: 92, nebula: ['#1b2a6b', '#3a1c71', '#0b3d5c'],
    hazard: 'Solar flare fronts sweep the Belt',
    station: { name: 'Port Meridian', x: 520, y: 1150 },
    gates: [{ to: 1, x: 3050, y: 1150, label: 'EMBER REACH' }],
    planets: [
      { id: 'kestrel', name: 'Kestrel Reach', kind: 'rocky', x: 980, y: 560, radius: 64,
        color: '#b0703a', color2: '#6e3f1d', credits: 220, resource: 'ore',
        find: 'Iron mesa terraces — old mining cuts, still warm.' },
      { id: 'vermilion', name: 'Vermilion Dunes', kind: 'desert', x: 2350, y: 480, radius: 78,
        color: '#e08a4a', color2: '#8a4a20', credits: 260, resource: 'ore',
        find: 'A dead relay tower broadcasting a looped distress call.' },
      { id: 'halcyon', name: 'Halcyon Ice', kind: 'ice', x: 2650, y: 1720, radius: 70,
        color: '#a8dcf0', color2: '#4a7ea8', credits: 300, resource: 'ice',
        find: 'Frozen archive vault under the ice shelf — intact.' },
    ],
    drones: 1, asteroids: 46,
  },
  {
    id: 'ember-reach', name: 'EMBER REACH', star: 'Cinder', starColor: '#ff8a4a',
    starX: 1700, starY: 1150, starR: 104, nebula: ['#5c1408', '#3a1c71', '#6b1b2a'],
    hazard: 'Pirate drones hunt the salvage fields',
    station: { name: 'Cinder Anchorage', x: 520, y: 420 },
    gates: [
      { to: 0, x: 350, y: 1150, label: 'THE FAR BELT' },
      { to: 2, x: 3050, y: 1150, label: 'THE SILENT DEEP' },
    ],
    planets: [
      { id: 'ember', name: 'Ember Deep', kind: 'lava', x: 1050, y: 1750, radius: 84,
        color: '#e04a1e', color2: '#5c1408', credits: 380, resource: 'ore',
        find: 'Plasma vents pulse in a slow, patient rhythm.' },
      { id: 'shattered', name: 'The Shattered Ring', kind: 'ringed', x: 2450, y: 620, radius: 52,
        color: '#d8b878', color2: '#7a5c2e', credits: 340, resource: 'crystal',
        find: 'Salvage field of a shattered ring station, holds still sealed.' },
      { id: 'tidepool', name: 'Tidepool Reef', kind: 'ocean', x: 2650, y: 1800, radius: 90,
        color: '#2e9e8f', color2: '#144a5c', credits: 320, resource: 'ice',
        find: 'Bio-luminescent reefs sing back at the scanner.' },
    ],
    drones: 3, asteroids: 58,
  },
  {
    id: 'silent-deep', name: 'THE SILENT DEEP', star: 'Pale Widow', starColor: '#cfe8ff',
    starX: 1700, starY: 1150, starR: 76, nebula: ['#0b3d5c', '#1b2a6b', '#2a0b4a'],
    hazard: 'Radiation veils eat hull and oxygen',
    station: { name: 'Widow’s Rest', x: 2900, y: 1900 },
    gates: [{ to: 1, x: 350, y: 1150, label: 'EMBER REACH' }],
    planets: [
      { id: 'monolith', name: 'The Silent Monolith', kind: 'crystal', x: 900, y: 520, radius: 58,
        color: '#b89ae8', color2: '#4a2a7a', credits: 520, resource: 'crystal',
        find: 'A black obelisk, warm to the scanner, older than the star.' },
      { id: 'gloaming', name: 'Gloaming Veil', kind: 'gas', x: 2400, y: 520, radius: 96,
        color: '#7a6ad8', color2: '#2a1c5c', credits: 440, resource: 'crystal',
        find: 'Storm bands hide something that moves against the wind.' },
      { id: 'cradle', name: 'Widow’s Cradle', kind: 'ice', x: 1300, y: 1850, radius: 66,
        color: '#c8e8f8', color2: '#5c8ab0', credits: 460, resource: 'ice',
        find: 'A generation ship asleep in the ice, lights still on.' },
    ],
    drones: 4, asteroids: 40,
  },
];

export const RESOURCE_INFO = {
  ore:     { name: 'Ferrous Ore',  color: '#e8a04a', price: 14 },
  ice:     { name: 'Water Ice',    color: '#9fd8f0', price: 11 },
  crystal: { name: 'Xenocrystal',  color: '#c89af0', price: 32 },
};

export const TOTAL_WORLDS = SYSTEMS.reduce((n, s) => n + s.planets.length, 0);
