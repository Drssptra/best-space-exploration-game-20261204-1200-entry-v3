// Void Cartographer — deterministic screenshot scenes behind ?shot=play|chart|dock|end.
// Each scene sets up a real mid-game state (charted worlds, cargo, upgrades,
// damage, drones hunting) and then steps the actual simulation, so every
// frame is exactly what a player would see. The cover (1-action) is mid-scan
// beside Halcyon Ice with pirate drones closing in — never a title screen.

import { STEP } from './config.js';
import {
  SCREEN, resetWorld, stepWorld, log, alert,
} from './world.js';

function step(world, seconds, input) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) stepWorld(world, input);
}

/** Mark the first `count` worlds charted and stock the ship like a veteran. */
function veteran(world, count) {
  let done = 0;
  for (const sys of world.systems) {
    for (const planet of sys.planets) {
      if (done < count) { planet.charted = true; done += 1; }
    }
  }
  world.charted = count;
  world.cores = count;
  world.credits = 1180;
  world.cargo = { ore: 6, ice: 4, crystal: 3 };
  world.upgrades = { engine: 1, scanner: 1, cargo: 1, plating: 1 };
  world.kills = 2;
  world.harvested = 17;
  world.warps = 2;
}

export function stageShot(name, world) {
  resetWorld(world);
  world.screen = SCREEN.PLAY;

  if (name === 'chart') {
    veteran(world, 5);
    world.systemIndex = 1;
    world.time = 55 * 5 + 31;
    const ship = world.ship;
    ship.x = 2050; ship.y = 1150; ship.angle = -0.4;
    ship.hull = 88; ship.fuel = 64; ship.oxygen = 71;
    log(world, 'The Shattered Ring: salvage field, holds still sealed.', '#7ae8ff');
    log(world, 'Data core 5/9 secured. +340 credits.', '#ffd27a');
    world.screen = SCREEN.CHART;
    step(world, 0.1, { x: 0, y: 0 });
    world.screen = SCREEN.CHART;
    return;
  }

  if (name === 'dock') {
    veteran(world, 6);
    world.systemIndex = 1;
    world.time = 55 * 7 + 12;
    world.credits = 1465;
    world.cargo = { ore: 0, ice: 0, crystal: 0 };
    const ship = world.ship;
    ship.x = 700; ship.y = 420; ship.angle = 0.2;
    ship.hull = 125; ship.fuel = 100; ship.oxygen = 100;
    world.dockedAt = 'Cinder Anchorage';
    log(world, 'Docked at Cinder Anchorage. Cargo sold +412 CR, services −96 CR.', '#9fe8a8');
    log(world, 'Tidepool Reef: bio-luminescent reefs sing back.', '#7ae8ff');
    world.screen = SCREEN.DOCK;
    return;
  }

  if (name === 'end') {
    veteran(world, 9);
    world.systemIndex = 0;
    world.time = 55 * 9 + 40;
    world.credits = 2140;
    world.kills = 5;
    world.harvested = 31;
    world.warps = 4;
    const ship = world.ship;
    ship.x = 760; ship.y = 1150; ship.angle = 0;
    ship.hull = 96; ship.fuel = 58; ship.oxygen = 82;
    world.over = true;
    world.won = true;
    world.endReason = 'Nine worlds charted, nine cores in the hold, home before the deadline. '
      + 'The Far Belt has a map now — and your name is on it.';
    world.score = 9 * 1000 + 9 * 350 + 2140 + 5 * 120 + 96 * 4 + 5 * 400;
    world.screen = SCREEN.END;
    return;
  }

  // Default: the cover. Mid-scan of Halcyon Ice in the Far Belt, four worlds
  // already charted, a pirate drone hunting, flare front approaching, cargo
  // half full, hull scuffed — the whole game in one frame.
  veteran(world, 4);
  world.systemIndex = 0;
  world.time = 55 * 5 + 38;
  const sys = world.systems[0];
  const halcyon = sys.planets.find((p) => p.id === 'halcyon');
  halcyon.charted = false;
  world.charted = 4;
  world.cores = 4;
  const ship = world.ship;
  ship.x = halcyon.x - 310;
  ship.y = halcyon.y - 30;
  ship.vx = 34; ship.vy = 12;
  ship.angle = Math.atan2(30, 310);
  ship.hull = 74; ship.fuel = 57; ship.oxygen = 63;
  // Bring the Belt's pirate in close and hunting, plus a second contact.
  sys.drones[0].x = ship.x - 270;
  sys.drones[0].y = ship.y - 215;
  sys.drones[0].state = 'hunt';
  sys.drones[0].hull = 30;
  sys.drones.push({
    x: ship.x + 560, y: ship.y + 265, vx: -40, vy: -30, angle: 2.4,
    hull: 18, state: 'hunt', fireT: 0.4, seed: 7, homeX: halcyon.x, homeY: halcyon.y,
  });
  // Flare front rolling in from the left edge of the frame.
  sys.flare.active = true;
  sys.flare.x = ship.x - 640;
  world.log = [];
  log(world, 'Vermilion Dunes: dead relay, distress loop still playing.', '#7ae8ff');
  log(world, 'Harvested 4 Xenocrystal. Hold 13/32.');
  log(world, 'Pirate drone on intercept course!', '#ff9a7a');
  log(world, 'Flare front inbound in THE FAR BELT.', '#ff9a7a');
  alert(world, '⚠ PIRATE DRONE HUNTING — SCAN HOLDING AT 68%');
  world.alertT = 3.2;
  // Step the real sim while scanning + thrusting so particles, bolts and the
  // scan beam are all live, then pin the scan at a photogenic 68%.
  step(world, 0.7, {
    x: 0.55, y: -0.18, boost: false, scan: true, fire: false,
    aimX: sys.drones[0].x, aimY: sys.drones[0].y, interact: false,
  });
  // Re-pin the contacts into frame and put bolts in flight both ways, so the
  // cover reads as a fight happening around the scan, not after it.
  sys.drones[0].x = ship.x - 195;
  sys.drones[0].y = ship.y - 165;
  sys.drones[0].state = 'hunt';
  sys.drones[0].angle = Math.atan2(ship.y - sys.drones[0].y, ship.x - sys.drones[0].x);
  sys.drones[1].x = ship.x + 330;
  sys.drones[1].y = ship.y + 270;
  // Two rich rocks in frame so the harvest loop reads at a glance.
  const rocks = [
    { dx: -270, dy: 185, resource: 'crystal', amount: 4, r: 30 },
    { dx: 105, dy: -245, resource: 'ice', amount: 3, r: 24 },
    { dx: -90, dy: 285, resource: 'ore', amount: 5, r: 34 },
  ];
  rocks.forEach((rock, i) => {
    const a = sys.asteroids[i];
    a.x = ship.x + rock.dx; a.y = ship.y + rock.dy;
    a.vx = 0; a.vy = 0; a.r = rock.r;
    a.rich = true; a.resource = rock.resource; a.amount = rock.amount;
  });
  sys.drones[1].state = 'hunt';
  sys.drones[1].angle = Math.atan2(ship.y - sys.drones[1].y, ship.x - sys.drones[1].x);
  sys.flare.x = ship.x - 655;
  world.bolts = [
    { x: ship.x - 85, y: ship.y - 72, vx: -460, vy: -390, life: 1, friendly: true },
    { x: ship.x - 135, y: ship.y - 114, vx: -460, vy: -390, life: 1, friendly: true },
    { x: ship.x - 115, y: ship.y - 98, vx: 400, vy: 338, life: 1, friendly: false },
    { x: ship.x + 190, y: ship.y + 158, vx: -340, vy: -278, life: 1, friendly: false },
    { x: ship.x + 255, y: ship.y + 212, vx: -340, vy: -278, life: 1, friendly: false },
  ];
  world.scanning = 'halcyon';
  world.scanProgress = 0.68;
  world.alertT = 3.2;
  world.screen = SCREEN.PLAY;
}
