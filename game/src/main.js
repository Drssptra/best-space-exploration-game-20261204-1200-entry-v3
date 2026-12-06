// Void Cartographer — entry point: canvas, keyboard/mouse input, fixed-step
// loop, screen flow, and the ?shot= screenshot scenes. No libraries, no
// network: open game/index.html through any static server and fly.

import { VIEW, STEP } from './config.js';
import {
  SCREEN, createWorld, resetWorld, stepWorld, buyUpgrade, log, alert, objective,
} from './world.js';
import { render, cameraFor } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;
const world = createWorld(seed);
const shot = params.get('shot');
if (shot) stageShot(shot, world);

const keys = new Set();
let interactQueued = false;
let mouse = { x: VIEW.width / 2, y: VIEW.height / 2, down: false };

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function launch() {
  if (world.screen === SCREEN.TITLE) {
    world.screen = SCREEN.PLAY;
    alert(world, 'CHART 9 WORLDS — HOME BY SOL 14');
    log(world, 'Undocked from Port Meridian. Kestrel Reach is nearest.', '#ffd27a');
  } else if (world.screen === SCREEN.END) {
    resetWorld(world);
    world.screen = SCREEN.PLAY;
    alert(world, 'NEW SURVEY CONTRACT — SOL 1');
  }
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
  if (event.repeat) return;
  keys.add(key);

  if (key === 'enter' && (world.screen === SCREEN.TITLE || world.screen === SCREEN.END)) launch();
  if (key === 'r' && world.screen === SCREEN.END) launch();
  if (key === 'p' && world.screen === SCREEN.PLAY) world.paused = !world.paused;
  if (key === 'm') {
    if (world.screen === SCREEN.PLAY) world.screen = SCREEN.CHART;
    else if (world.screen === SCREEN.CHART) world.screen = SCREEN.PLAY;
  }
  if (key === 'e') {
    if (world.screen === SCREEN.DOCK) {
      world.screen = SCREEN.PLAY;
      world.ship.docked = false;
      log(world, `Undocked from ${world.dockedAt}. Safe flying, cartographer.`);
      alert(world, objective(world).text);
    } else if (world.screen === SCREEN.PLAY) {
      interactQueued = true;
    }
  }
  if (key === 'enter' && world.screen === SCREEN.DOCK) {
    world.screen = SCREEN.PLAY;
    world.ship.docked = false;
  }
  if (world.screen === SCREEN.DOCK && ['1', '2', '3', '4'].includes(key)) {
    buyUpgrade(world, Number(key) - 1);
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

canvas.addEventListener('mousemove', (event) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width) * VIEW.width;
  mouse.y = ((event.clientY - rect.top) / rect.height) * VIEW.height;
});
canvas.addEventListener('mousedown', () => {
  mouse.down = true;
  if (world.screen === SCREEN.TITLE || world.screen === SCREEN.END) launch();
});
window.addEventListener('mouseup', () => { mouse.down = false; });

function readInput() {
  let x = 0;
  let y = 0;
  if (keys.has('a') || keys.has('arrowleft')) x -= 1;
  if (keys.has('d') || keys.has('arrowright')) x += 1;
  if (keys.has('w') || keys.has('arrowup')) y -= 1;
  if (keys.has('s') || keys.has('arrowdown')) y += 1;
  const cam = cameraFor(world, VIEW);
  const input = {
    x, y,
    boost: keys.has('shift'),
    scan: keys.has(' '),
    fire: mouse.down || keys.has('j'),
    aimX: mouse.x + cam.x,
    aimY: mouse.y + cam.y,
    interact: interactQueued,
  };
  interactQueued = false;
  return input;
}

let last = performance.now();
let accumulator = 0;
let statusT = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!shot) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      stepWorld(world, readInput());
      accumulator -= STEP;
    }
  } else {
    // Screenshot scenes hold still except for cosmetic time (twinkle, rings).
    world.time += elapsed * 0.25;
  }
  render(ctx, world, VIEW);
  statusT -= elapsed;
  if (statusT <= 0) {
    statusT = 1.5;
    const ship = world.ship;
    statusEl.textContent = `Void Cartographer. ${objective(world).text}. `
      + `Hull ${Math.round(ship.hull)}, fuel ${Math.round(ship.fuel)}, oxygen ${Math.round(ship.oxygen)}. `
      + `${world.charted} of 9 worlds charted.`;
  }
}
requestAnimationFrame(frame);
