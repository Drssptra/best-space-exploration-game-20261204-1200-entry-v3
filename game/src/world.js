// Void Cartographer — world state and simulation. Pure logic, no drawing:
// main.js feeds it input, render.js reads it. Everything is seeded.

import {
  WORLD, STEP, SOL_SECONDS, MISSION_SOLS, SCAN_RADIUS, DOCK_RADIUS,
  GATE_RADIUS, HARVEST_RADIUS, SHIP, SYSTEMS, UPGRADES, RESOURCE_INFO,
} from './config.js';
import { makeRng, hashString } from './random.js';

export const SCREEN = { TITLE: 'title', PLAY: 'play', CHART: 'chart', DOCK: 'dock', END: 'end' };

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

export function createWorld(seed = 1) {
  const world = {
    seed, time: 0, screen: SCREEN.TITLE, paused: false,
    systemIndex: 0, charted: 0, cores: 0, credits: 240, score: 0,
    kills: 0, harvested: 0, warps: 0, won: false, over: false, endReason: '',
    log: [], alert: '', alertT: 0, shake: 0, flash: 0,
    upgrades: { engine: 0, scanner: 0, cargo: 0, plating: 0 },
    cargo: { ore: 0, ice: 0, crystal: 0 },
    ship: null, systems: [], bolts: [], particles: [], floaters: [],
    scanning: null, scanProgress: 0, near: null, dockedAt: null,
  };
  resetWorld(world);
  return world;
}

export function cargoUsed(world) {
  return world.cargo.ore + world.cargo.ice + world.cargo.crystal;
}
export function cargoMax(world) { return 18 + world.upgrades.cargo * 14; }
export function hullMax(world) { return 100 + world.upgrades.plating * 25; }
export function scanRange(world) { return SCAN_RADIUS * (1 + world.upgrades.scanner * 0.35); }
export function solOf(world) { return Math.min(MISSION_SOLS, 1 + Math.floor(world.time / SOL_SECONDS)); }
export function solFrac(world) { return (world.time % SOL_SECONDS) / SOL_SECONDS; }

export function log(world, text, color = '#cfe3ff') {
  world.log.unshift({ text, color, t: world.time });
  if (world.log.length > 7) world.log.pop();
}
export function alert(world, text) { world.alert = text; world.alertT = 3.2; }

function buildSystem(def, seed) {
  const rng = makeRng(seed ^ hashString(def.id));
  const asteroids = [];
  for (let i = 0; i < def.asteroids; i += 1) {
    const x = 160 + rng() * (WORLD.width - 320);
    const y = 160 + rng() * (WORLD.height - 320);
    if (dist(x, y, def.starX, def.starY) < def.starR + 190) continue;
    if (def.planets.some((p) => dist(x, y, p.x, p.y) < p.radius + 130)) continue;
    const rich = rng() < 0.34;
    asteroids.push({
      x, y, r: 13 + rng() * 30, rot: rng() * Math.PI * 2,
      spin: (rng() - 0.5) * 0.5, vx: (rng() - 0.5) * 14, vy: (rng() - 0.5) * 14,
      seed: rng() * 1000, rich,
      resource: rich ? ['ore', 'ice', 'crystal'][Math.floor(rng() * 3)] : null,
      amount: rich ? 2 + Math.floor(rng() * 4) : 0,
    });
  }
  const drones = [];
  for (let i = 0; i < def.drones; i += 1) {
    const anchor = def.planets[i % def.planets.length];
    drones.push({
      x: anchor.x + 320 + rng() * 240, y: anchor.y - 200 + rng() * 400,
      vx: 0, vy: 0, angle: rng() * Math.PI * 2, hull: 30, state: 'patrol',
      fireT: 1 + rng() * 2, seed: rng() * 1000, homeX: anchor.x, homeY: anchor.y,
    });
  }
  // Radiation veils only haunt the Silent Deep; elsewhere they are harmless
  // nebula colour. Flare fronts sweep every system on a slow cycle.
  const veils = def.id === 'silent-deep'
    ? [{ x: 1500, y: 800, r: 430 }, { x: 2500, y: 1500, r: 380 }, { x: 800, y: 1500, r: 340 }]
    : [{ x: 1200, y: 1500, r: 520 }, { x: 2600, y: 900, r: 460 }];
  return {
    def, asteroids, drones, veils,
    planets: def.planets.map((p) => ({ ...p, charted: false, pulse: rng() * 6 })),
    flare: { x: -500, active: false, next: 26 + rng() * 30, warned: false },
    stars: Array.from({ length: 760 }, () => ({
      x: rng() * WORLD.width, y: rng() * WORLD.height,
      r: 0.6 + rng() * 1.9, tw: rng() * 6.28, layer: Math.floor(rng() * 3),
    })),
  };
}

export function resetWorld(world) {
  world.time = 0; world.systemIndex = 0; world.charted = 0; world.cores = 0;
  world.credits = 240; world.score = 0; world.kills = 0; world.harvested = 0;
  world.warps = 0; world.won = false; world.over = false; world.endReason = '';
  world.log = []; world.alert = ''; world.alertT = 0; world.shake = 0; world.flash = 0;
  world.upgrades = { engine: 0, scanner: 0, cargo: 0, plating: 0 };
  world.cargo = { ore: 0, ice: 0, crystal: 0 };
  world.bolts = []; world.particles = []; world.floaters = [];
  world.scanning = null; world.scanProgress = 0; world.near = null; world.dockedAt = null;
  world.systems = SYSTEMS.map((def) => buildSystem(def, world.seed));
  const home = SYSTEMS[0].station;
  world.ship = {
    x: home.x + 190, y: home.y, vx: 0, vy: 0, angle: 0,
    hull: 100, fuel: 100, oxygen: 100, thrusting: false, boosting: false,
    fireT: 0, hurtT: 0, docked: false,
  };
  log(world, 'Survey contract signed at Port Meridian.', '#ffd27a');
  log(world, 'Chart 9 worlds across 3 systems. Home by Sol 14.');
  return world;
}

export function currentSystem(world) { return world.systems[world.systemIndex]; }

function burst(world, x, y, color, n = 16, speed = 160) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.25 + Math.random());
    world.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: 0.5 + Math.random() * 0.8, maxLife: 1.3, color, r: 1.5 + Math.random() * 2.5,
    });
  }
}

function floater(world, x, y, text, color = '#ffd27a') {
  world.floaters.push({ x, y, text, color, life: 2.2 });
}

function damage(world, amount, why) {
  const ship = world.ship;
  const cut = amount * (1 - world.upgrades.plating * 0.12);
  ship.hull -= cut; ship.hurtT = 0.35; world.shake = Math.min(14, world.shake + cut * 0.5);
  if (ship.hull <= 0) endGame(world, false, why || 'The hull gave way in the dark.');
}

function endGame(world, won, reason) {
  if (world.over) return;
  world.over = true; world.won = won; world.endReason = reason;
  world.screen = SCREEN.END;
  world.score = world.charted * 1000 + world.cores * 350 + world.credits
    + world.kills * 120 + Math.round(world.ship.hull) * 4
    + (won ? (MISSION_SOLS - solOf(world) + 1) * 400 : 0);
  if (won) burst(world, world.ship.x, world.ship.y, '#ffd27a', 60, 260);
}

/** What the ship is close enough to interact with right now. */
export function nearestInteraction(world) {
  const ship = world.ship;
  const sys = currentSystem(world);
  const st = sys.def.station;
  if (dist(ship.x, ship.y, st.x, st.y) < DOCK_RADIUS) {
    return { kind: 'dock', label: `E — DOCK AT ${st.name.toUpperCase()}`, x: st.x, y: st.y };
  }
  for (const gate of sys.def.gates) {
    if (dist(ship.x, ship.y, gate.x, gate.y) < GATE_RADIUS) {
      return { kind: 'gate', gate, label: `E — WARP TO ${gate.label}`, x: gate.x, y: gate.y };
    }
  }
  for (const p of sys.planets) {
    if (!p.charted && dist(ship.x, ship.y, p.x, p.y) < scanRange(world) + p.radius) {
      return { kind: 'scan', planet: p, label: `HOLD SPACE — SCAN ${p.name.toUpperCase()}`, x: p.x, y: p.y };
    }
  }
  for (const a of sys.asteroids) {
    if (a.rich && a.amount > 0 && dist(ship.x, ship.y, a.x, a.y) < HARVEST_RADIUS + a.r) {
      return { kind: 'harvest', rock: a, label: `E — HARVEST ${RESOURCE_INFO[a.resource].name.toUpperCase()}`, x: a.x, y: a.y };
    }
  }
  return null;
}

/** Nearest uncharted world anywhere, for the objective marker. */
export function objective(world) {
  const ship = world.ship;
  if (world.charted >= 9) {
    const home = SYSTEMS[0].station;
    return world.systemIndex === 0
      ? { text: 'ALL WORLDS CHARTED — DOCK AT PORT MERIDIAN', x: home.x, y: home.y, here: true }
      : { text: 'ALL WORLDS CHARTED — WARP HOME TO THE FAR BELT', here: false };
  }
  const sys = currentSystem(world);
  let best = null;
  for (const p of sys.planets) {
    if (p.charted) continue;
    const d = dist(ship.x, ship.y, p.x, p.y);
    if (!best || d < best.d) best = { planet: p, d };
  }
  if (best) {
    return { text: `CHART ${best.planet.name.toUpperCase()} — ${Math.round(best.d)}m`, x: best.planet.x, y: best.planet.y, here: true };
  }
  const gate = sys.def.gates.find((g) => world.systems[g.to].planets.some((p) => !p.charted))
    || sys.def.gates[0];
  return { text: `SYSTEM CHARTED — WARP TO ${gate.label}`, x: gate.x, y: gate.y, here: true };
}

function completeScan(world, planet) {
  planet.charted = true;
  world.charted += 1; world.cores += 1;
  world.credits += planet.credits;
  const room = cargoMax(world) - cargoUsed(world);
  const take = Math.min(room, 3);
  if (take > 0) world.cargo[planet.resource] += take;
  if (planet.resource === 'ice') world.ship.oxygen = Math.min(100, world.ship.oxygen + 35);
  world.scanning = null; world.scanProgress = 0;
  burst(world, planet.x, planet.y, '#7ae8ff', 42, 220);
  floater(world, planet.x, planet.y - planet.radius - 26,
    `${planet.name.toUpperCase()} CHARTED  +${planet.credits} CR  +1 DATA CORE`, '#7ae8ff');
  log(world, `${planet.name}: ${planet.find}`, '#7ae8ff');
  log(world, `Data core ${world.cores}/9 secured. +${planet.credits} credits.`, '#ffd27a');
  alert(world, `${planet.name.toUpperCase()} CHARTED — ${world.charted}/9 WORLDS`);
}

function dock(world) {
  const sys = currentSystem(world);
  const ship = world.ship;
  ship.docked = true; world.dockedAt = sys.def.station.name;
  world.screen = SCREEN.DOCK;
  // Sell the hold, then top everything up if the credits stretch.
  let earned = 0;
  for (const key of Object.keys(world.cargo)) {
    earned += world.cargo[key] * RESOURCE_INFO[key].price;
    world.cargo[key] = 0;
  }
  world.credits += earned;
  const fuelNeed = Math.ceil(100 - ship.fuel);
  const hullNeed = Math.ceil(hullMax(world) - ship.hull);
  const bill = Math.min(world.credits, fuelNeed * 2 + hullNeed * 2);
  world.credits -= bill;
  ship.fuel = 100; ship.hull = hullMax(world); ship.oxygen = 100;
  ship.vx = 0; ship.vy = 0;
  log(world, `Docked at ${sys.def.station.name}. Cargo sold +${earned} CR, services −${bill} CR.`, '#9fe8a8');
  alert(world, `DOCKED — ${sys.def.station.name.toUpperCase()}`);
  if (world.charted >= 9 && world.systemIndex === 0) {
    endGame(world, true, 'Nine worlds charted, nine cores in the hold, home before the deadline. The Far Belt has a map now — and your name is on it.');
  }
}

export function buyUpgrade(world, index) {
  const up = UPGRADES[index];
  if (!up) return;
  const level = world.upgrades[up.id];
  if (level >= 3) { log(world, `${up.name} is already at Mk III.`, '#ff9a7a'); return; }
  const cost = up.base * (level + 1);
  if (world.credits < cost) { log(world, `Not enough credits for ${up.name} Mk ${level + 1} (${cost} CR).`, '#ff9a7a'); return; }
  world.credits -= cost;
  world.upgrades[up.id] += 1;
  if (up.id === 'plating') world.ship.hull = hullMax(world);
  log(world, `${up.name} upgraded to Mk ${level + 1} for ${cost} CR.`, '#9fe8a8');
  alert(world, `${up.name.toUpperCase()} MK ${level + 1} INSTALLED`);
}

function warp(world, gate) {
  world.systemIndex = gate.to;
  world.warps += 1;
  const sys = currentSystem(world);
  const back = sys.def.gates.find((g) => g.label.includes(SYSTEMS[world.systemIndex].name.replace('THE ', '')))
    || sys.def.gates[0];
  const ship = world.ship;
  ship.x = back.x + 220; ship.y = back.y; ship.vx = 120; ship.vy = 0; ship.angle = 0;
  ship.fuel = Math.max(0, ship.fuel - 6);
  world.flash = 0.7; world.scanning = null; world.scanProgress = 0;
  burst(world, ship.x, ship.y, '#c89af0', 50, 300);
  log(world, `Warped to ${sys.def.name}. ${sys.def.hazard}.`, '#c89af0');
  alert(world, sys.def.name);
}

/**
 * Advance the simulation one fixed step.
 * input: {x, y, boost, scan, fire, aimX, aimY, interact} — interact is an
 * edge-triggered "pressed E this frame" flag handled by main.js.
 */
export function stepWorld(world, input) {
  if (world.over || world.paused) return;
  if (world.screen !== SCREEN.PLAY) return;
  const dt = STEP;
  const ship = world.ship;
  const sys = currentSystem(world);
  world.time += dt;
  world.alertT = Math.max(0, world.alertT - dt);
  world.shake = Math.max(0, world.shake - dt * 26);
  world.flash = Math.max(0, world.flash - dt);
  ship.hurtT = Math.max(0, ship.hurtT - dt);
  ship.fireT = Math.max(0, ship.fireT - dt);

  if (world.time > SOL_SECONDS * MISSION_SOLS) {
    endGame(world, false, 'Sol 14 came and went. The contract lapsed with the chart unfinished.');
    return;
  }

  // --- ship movement -------------------------------------------------------
  const engineMul = 1 + world.upgrades.engine * 0.18;
  const mag = Math.hypot(input.x, input.y);
  ship.thrusting = mag > 0.05 && ship.fuel > 0;
  ship.boosting = ship.thrusting && input.boost && ship.fuel > 0;
  if (ship.thrusting) {
    const boostMul = ship.boosting ? 1.9 : 1;
    ship.vx += (input.x / Math.max(mag, 1)) * SHIP.accel * engineMul * boostMul * dt;
    ship.vy += (input.y / Math.max(mag, 1)) * SHIP.accel * engineMul * boostMul * dt;
    ship.fuel = Math.max(0, ship.fuel - (ship.boosting ? SHIP.boostBurn : SHIP.thrustBurn) * dt);
    const want = Math.atan2(input.y, input.x);
    let turn = want - ship.angle;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    ship.angle += clamp(turn, -SHIP.turnRate * dt, SHIP.turnRate * dt);
    if (Math.random() < 0.85) {
      world.particles.push({
        x: ship.x - Math.cos(ship.angle) * 18, y: ship.y - Math.sin(ship.angle) * 18,
        vx: -Math.cos(ship.angle) * (120 + Math.random() * 90) + ship.vx * 0.3,
        vy: -Math.sin(ship.angle) * (120 + Math.random() * 90) + ship.vy * 0.3,
        life: 0.35 + Math.random() * 0.3, maxLife: 0.65,
        color: ship.boosting ? '#7ae8ff' : '#ffb04a', r: 2 + Math.random() * 2.6,
      });
    }
  }
  const speed = Math.hypot(ship.vx, ship.vy);
  const cap = SHIP.maxSpeed * engineMul * (ship.boosting ? 1.55 : 1);
  if (speed > cap) { ship.vx *= cap / speed; ship.vy *= cap / speed; }
  ship.vx *= 0.995; ship.vy *= 0.995;
  ship.x = clamp(ship.x + ship.vx * dt, 40, WORLD.width - 40);
  ship.y = clamp(ship.y + ship.vy * dt, 40, WORLD.height - 40);

  // Oxygen always ticks; ice and stations refill it.
  ship.oxygen -= SHIP.oxygenDrain * dt;
  const inVeil = sys.def.id === 'silent-deep'
    && sys.veils.some((v) => dist(ship.x, ship.y, v.x, v.y) < v.r);
  if (inVeil) {
    ship.oxygen -= 1.5 * dt;
    damage(world, 1.6 * dt, 'The radiation veil ate through the hull.');
    if (Math.random() < 0.02) log(world, 'Radiation veil — hull and oxygen draining!', '#ff9a7a');
  }
  if (ship.oxygen <= 0) { ship.oxygen = 0; endGame(world, false, 'The oxygen ran out among uncharted stars.'); return; }
  if (ship.fuel <= 0 && speed < 12) {
    endGame(world, false, 'Dead in the water — tanks dry, no station in reach.');
    return;
  }

  // Star gravity well and corona burn.
  const starD = dist(ship.x, ship.y, sys.def.starX, sys.def.starY);
  if (starD < sys.def.starR + 320) {
    const pull = 60 * (1 - (starD - sys.def.starR) / 320);
    ship.vx += ((sys.def.starX - ship.x) / starD) * pull * dt;
    ship.vy += ((sys.def.starY - ship.y) / starD) * pull * dt;
    if (starD < sys.def.starR + 70) damage(world, 9 * dt, 'The corona of ' + sys.def.star + ' took the ship.');
  }

  // --- interactions --------------------------------------------------------
  world.near = nearestInteraction(world);
  if (input.interact && world.near) {
    if (world.near.kind === 'dock') { dock(world); return; }
    if (world.near.kind === 'gate') warp(world, world.near.gate);
    if (world.near.kind === 'harvest') {
      const rock = world.near.rock;
      const room = cargoMax(world) - cargoUsed(world);
      if (room <= 0) { alert(world, 'CARGO HOLD FULL — SELL AT A STATION'); }
      else {
        const take = Math.min(room, rock.amount);
        rock.amount -= take; if (rock.amount <= 0) rock.rich = false;
        world.cargo[rock.resource] += take; world.harvested += take;
        burst(world, rock.x, rock.y, RESOURCE_INFO[rock.resource].color, 22, 150);
        floater(world, rock.x, rock.y - rock.r - 14,
          `+${take} ${RESOURCE_INFO[rock.resource].name.toUpperCase()}`, RESOURCE_INFO[rock.resource].color);
        log(world, `Harvested ${take} ${RESOURCE_INFO[rock.resource].name}. Hold ${cargoUsed(world)}/${cargoMax(world)}.`);
      }
    }
  }

  // --- scanning ------------------------------------------------------------
  const scanTarget = sys.planets.find((p) => !p.charted
    && dist(ship.x, ship.y, p.x, p.y) < scanRange(world) + p.radius);
  if (input.scan && scanTarget) {
    if (world.scanning !== scanTarget.id) { world.scanning = scanTarget.id; world.scanProgress = 0; }
    world.scanProgress += dt / (3.4 - world.upgrades.scanner * 0.6);
    if (Math.random() < 0.5) {
      const a = Math.random() * Math.PI * 2;
      world.particles.push({
        x: scanTarget.x + Math.cos(a) * scanTarget.radius, y: scanTarget.y + Math.sin(a) * scanTarget.radius,
        vx: (ship.x - scanTarget.x) * 0.35, vy: (ship.y - scanTarget.y) * 0.35,
        life: 0.6, maxLife: 0.6, color: '#7ae8ff', r: 1.8,
      });
    }
    if (world.scanProgress >= 1) completeScan(world, scanTarget);
  } else if (!input.scan) {
    world.scanning = null; world.scanProgress = Math.max(0, world.scanProgress - dt * 0.5);
  }

  // --- blaster -------------------------------------------------------------
  if (input.fire && ship.fireT <= 0) {
    ship.fireT = 0.22;
    const aim = Math.atan2(input.aimY - ship.y, input.aimX - ship.x);
    world.bolts.push({
      x: ship.x + Math.cos(aim) * 20, y: ship.y + Math.sin(aim) * 20,
      vx: Math.cos(aim) * 640 + ship.vx * 0.4, vy: Math.sin(aim) * 640 + ship.vy * 0.4,
      life: 1.1, friendly: true,
    });
  }

  // --- asteroids -----------------------------------------------------------
  for (const a of sys.asteroids) {
    a.rot += a.spin * dt;
    a.x += a.vx * dt; a.y += a.vy * dt;
    if (a.x < 60 || a.x > WORLD.width - 60) a.vx *= -1;
    if (a.y < 60 || a.y > WORLD.height - 60) a.vy *= -1;
    const d = dist(ship.x, ship.y, a.x, a.y);
    if (d < a.r + SHIP.radius) {
      const nx = (ship.x - a.x) / Math.max(d, 1);
      const ny = (ship.y - a.y) / Math.max(d, 1);
      ship.x = a.x + nx * (a.r + SHIP.radius + 2);
      ship.y = a.y + ny * (a.r + SHIP.radius + 2);
      const impact = Math.abs(ship.vx * nx + ship.vy * ny);
      ship.vx = nx * Math.max(90, impact * 0.7);
      ship.vy = ny * Math.max(90, impact * 0.7);
      if (impact > 70) {
        damage(world, (impact - 60) * 0.09, 'An asteroid collision breached the hull.');
        burst(world, ship.x, ship.y, '#ffb04a', 18, 180);
        log(world, 'Asteroid impact! Hull ' + Math.max(0, Math.round(ship.hull)) + '.', '#ff9a7a');
      }
    }
  }

  // --- pirate drones -------------------------------------------------------
  for (const drone of sys.drones) {
    if (drone.hull <= 0) continue;
    const d = dist(ship.x, ship.y, drone.x, drone.y);
    drone.state = d < 640 ? 'hunt' : 'patrol';
    let tx; let ty;
    if (drone.state === 'hunt') {
      // Close to firing range, then back off to keep ~230m of standoff.
      if (d < 230) { tx = drone.x + (drone.x - ship.x); ty = drone.y + (drone.y - ship.y); }
      else { tx = ship.x; ty = ship.y; }
    } else {
      const t = world.time * 0.25 + drone.seed;
      tx = drone.homeX + Math.cos(t) * 300;
      ty = drone.homeY + Math.sin(t * 1.3) * 220;
    }
    const dd = Math.max(dist(drone.x, drone.y, tx, ty), 1);
    drone.vx += ((tx - drone.x) / dd) * 210 * dt;
    drone.vy += ((ty - drone.y) / dd) * 210 * dt;
    drone.vx *= 0.985; drone.vy *= 0.985;
    drone.x += drone.vx * dt; drone.y += drone.vy * dt;
    drone.angle = Math.atan2(ship.y - drone.y, ship.x - drone.x);
    drone.fireT -= dt;
    if (drone.state === 'hunt' && d < 520 && drone.fireT <= 0) {
      drone.fireT = 1.5 + Math.random() * 0.9;
      const lead = 0.45;
      const aim = Math.atan2(ship.y + ship.vy * lead - drone.y, ship.x + ship.vx * lead - drone.x);
      world.bolts.push({
        x: drone.x, y: drone.y,
        vx: Math.cos(aim) * 430, vy: Math.sin(aim) * 430, life: 1.6, friendly: false,
      });
    }
    if (d < 34) damage(world, 14 * dt, 'A pirate drone tore the hull open.');
  }

  // --- bolts ---------------------------------------------------------------
  for (const bolt of world.bolts) {
    bolt.x += bolt.vx * dt; bolt.y += bolt.vy * dt; bolt.life -= dt;
    if (bolt.friendly) {
      for (const drone of sys.drones) {
        if (drone.hull > 0 && dist(bolt.x, bolt.y, drone.x, drone.y) < 24) {
          drone.hull -= 12; bolt.life = 0;
          burst(world, drone.x, drone.y, '#ff7a5c', 10, 150);
          if (drone.hull <= 0) {
            world.kills += 1; world.credits += 90;
            burst(world, drone.x, drone.y, '#ffb04a', 46, 280);
            floater(world, drone.x, drone.y - 30, 'DRONE DOWN  +90 CR SALVAGE', '#ffb04a');
            log(world, 'Pirate drone destroyed. +90 CR salvage.', '#ffb04a');
          }
          break;
        }
      }
    } else if (dist(bolt.x, bolt.y, ship.x, ship.y) < SHIP.radius + 4) {
      bolt.life = 0;
      damage(world, 6, 'Pirate fire breached the hull.');
      burst(world, ship.x, ship.y, '#ff7a5c', 12, 170);
    }
  }
  world.bolts = world.bolts.filter((b) => b.life > 0);

  // --- solar flare front ---------------------------------------------------
  const flare = sys.flare;
  if (!flare.active) {
    flare.next -= dt;
    if (flare.next < 6 && !flare.warned) {
      flare.warned = true;
      alert(world, '⚠ SOLAR FLARE FRONT INBOUND — FIND COVER BEHIND A WORLD');
      log(world, 'Flare front inbound in ' + sys.def.name + '.', '#ff9a7a');
    }
    if (flare.next <= 0) { flare.active = true; flare.x = -260; flare.warned = false; }
  } else {
    flare.x += 330 * dt;
    const sheltered = sys.planets.some((p) => dist(ship.x, ship.y, p.x, p.y) < p.radius + 90);
    if (Math.abs(ship.x - flare.x) < 130 && !sheltered) {
      damage(world, 7 * dt, 'The flare front cooked the ship.');
      ship.oxygen -= 2.2 * dt;
    }
    if (flare.x > WORLD.width + 300) {
      flare.active = false; flare.next = 34 + Math.random() * 26;
      log(world, 'Flare front passed.', '#9fe8a8');
    }
  }

  // --- particles & floaters ------------------------------------------------
  for (const p of world.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  world.particles = world.particles.filter((p) => p.life > 0).slice(-420);
  for (const f of world.floaters) { f.y -= 26 * dt; f.life -= dt; }
  world.floaters = world.floaters.filter((f) => f.life > 0);
}
