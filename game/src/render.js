// Void Cartographer — all drawing: nebula, star, worlds, ship, drones, and
// the full HUD (gauges, minimap, objective, cargo manifest, discovery log).

import {
  VIEW, WORLD, MISSION_SOLS, SYSTEMS, UPGRADES, RESOURCE_INFO, TOTAL_WORLDS,
} from './config.js';
import {
  SCREEN, currentSystem, cargoUsed, cargoMax, hullMax, scanRange,
  solOf, solFrac, objective,
} from './world.js';

const FONT = '"Segoe UI", system-ui, sans-serif';
const MONO = '"Consolas", "SF Mono", monospace';

function panel(ctx, x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(8, 14, 32, ${alpha})`;
  ctx.strokeStyle = 'rgba(122, 184, 255, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill(); ctx.stroke();
}

function text(ctx, str, x, y, size = 13, color = '#dbe9ff', align = 'left', weight = 600, font = FONT) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function gauge(ctx, x, y, w, label, value, max, color) {
  text(ctx, label, x, y + 7, 11, '#9fc0e8', 'left', 700, MONO);
  const bx = x + 52; const bw = w - 122;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath(); ctx.roundRect(bx, y, bw, 13, 4); ctx.fill();
  const frac = Math.max(0, Math.min(1, value / max));
  ctx.fillStyle = frac < 0.25 ? '#ff5c4a' : color;
  if (frac > 0) { ctx.beginPath(); ctx.roundRect(bx, y, bw * frac, 13, 4); ctx.fill(); }
  text(ctx, `${Math.max(0, Math.round(value))}/${max}`, x + w, y + 7, 11, '#dbe9ff', 'right', 700, MONO);
}

export function cameraFor(world, view) {
  const ship = world.ship;
  return {
    x: Math.max(0, Math.min(WORLD.width - view.width, ship.x - view.width / 2)),
    y: Math.max(0, Math.min(WORLD.height - view.height, ship.y - view.height / 2)),
  };
}

function drawBackdrop(ctx, world, view, cam) {
  const sys = currentSystem(world);
  const grad = ctx.createLinearGradient(0, 0, view.width, view.height);
  grad.addColorStop(0, '#04060f');
  grad.addColorStop(0.55, '#0a1026');
  grad.addColorStop(1, '#05070f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.width, view.height);

  // Nebula veils: big soft colour washes that drift with parallax.
  sys.veils.forEach((veil, i) => {
    const px = veil.x - cam.x * 0.55;
    const py = veil.y - cam.y * 0.55;
    const g = ctx.createRadialGradient(px, py, 0, px, py, veil.r);
    g.addColorStop(0, sys.def.nebula[i % 3] + 'cc');
    g.addColorStop(0.6, sys.def.nebula[(i + 1) % 3] + '55');
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(px, py, veil.r, 0, Math.PI * 2); ctx.fill();
  });
  // Extra distant nebula blobs for density.
  for (let i = 0; i < 5; i += 1) {
    const px = ((i * 613 + 240) % WORLD.width) - cam.x * 0.35;
    const py = ((i * 389 + 180) % WORLD.height) - cam.y * 0.35;
    const g = ctx.createRadialGradient(px, py, 0, px, py, 340);
    g.addColorStop(0, sys.def.nebula[i % 3] + '44');
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(px, py, 340, 0, Math.PI * 2); ctx.fill();
  }

  // Distant spiral galaxies, fixed in deep space.
  for (let i = 0; i < 4; i += 1) {
    const gx = ((i * 941 + 420) % WORLD.width) - cam.x * 0.18;
    const gy = ((i * 571 + 300) % WORLD.height) - cam.y * 0.18;
    if (gx < -120 || gy < -120 || gx > view.width + 120 || gy > view.height + 120) continue;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(i * 1.1 + 0.4);
    for (let arm = 0; arm < 2; arm += 1) {
      ctx.save();
      ctx.rotate(arm * Math.PI);
      for (let s = 0; s < 26; s += 1) {
        const t = s / 26;
        const ang = t * 2.4;
        const rr = 6 + t * 62;
        ctx.globalAlpha = 0.5 * (1 - t) + 0.08;
        ctx.fillStyle = i % 2 ? '#c8b8ff' : '#a8d8ff';
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * rr, Math.sin(ang) * rr * 0.42, 2.6 - t * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Three parallax star layers.
  for (const star of sys.stars) {
    const par = [0.25, 0.5, 0.8][star.layer];
    const sx = star.x - cam.x * par;
    const sy = star.y - cam.y * par;
    if (sx < -4 || sy < -4 || sx > view.width + 4 || sy > view.height + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(world.time * 2 + star.tw);
    ctx.globalAlpha = tw * (0.4 + star.layer * 0.3);
    ctx.fillStyle = star.layer === 2 ? '#ffffff' : '#bcd6ff';
    ctx.beginPath(); ctx.arc(sx, sy, star.r, 0, Math.PI * 2); ctx.fill();
    if (star.layer === 2 && star.r > 2.1) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx - 7, sy); ctx.lineTo(sx + 7, sy);
      ctx.moveTo(sx, sy - 7); ctx.lineTo(sx, sy + 7);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, world, cam) {
  const sys = currentSystem(world);
  const x = sys.def.starX - cam.x;
  const y = sys.def.starY - cam.y;
  const r = sys.def.starR;
  const corona = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 3.4);
  corona.addColorStop(0, sys.def.starColor + 'aa');
  corona.addColorStop(0.35, sys.def.starColor + '33');
  corona.addColorStop(1, 'transparent');
  ctx.fillStyle = corona;
  ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, Math.PI * 2); ctx.fill();
  // Rotating corona rays.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(world.time * 0.05);
  for (let i = 0; i < 12; i += 1) {
    ctx.rotate(Math.PI / 6);
    const len = r * (1.5 + 0.35 * Math.sin(world.time * 1.7 + i * 2.1));
    const ray = ctx.createLinearGradient(r * 0.7, 0, len, 0);
    ray.addColorStop(0, sys.def.starColor + '66');
    ray.addColorStop(1, 'transparent');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(r * 0.7, -7); ctx.lineTo(len, 0); ctx.lineTo(r * 0.7, 7);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  const body = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.45, sys.def.starColor);
  body.addColorStop(1, '#e07a2e');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  text(ctx, sys.def.star.toUpperCase(), x, y + r + 20, 13, sys.def.starColor, 'center', 800, MONO);
}

function drawPlanet(ctx, world, planet, cam) {
  const x = planet.x - cam.x;
  const y = planet.y - cam.y;
  const r = planet.radius;
  if (x < -r * 3 || y < -r * 3 || x > VIEW.width + r * 3 || y > VIEW.height + r * 3) return;

  // Atmosphere glow.
  const glow = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 1.65);
  glow.addColorStop(0, planet.color + '55');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, r * 1.65, 0, Math.PI * 2); ctx.fill();

  // Ring behind the body for the Shattered Ring.
  if (planet.kind === 'ringed') {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(-0.32);
    for (let i = 0; i < 4; i += 1) {
      ctx.strokeStyle = `rgba(216, 184, 120, ${0.55 - i * 0.11})`;
      ctx.lineWidth = 7 - i;
      ctx.beginPath(); ctx.ellipse(0, 0, r * (1.55 + i * 0.22), r * (0.42 + i * 0.06), 0, Math.PI, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  const body = ctx.createRadialGradient(x - r * 0.38, y - r * 0.38, r * 0.12, x, y, r);
  body.addColorStop(0, planet.color);
  body.addColorStop(0.72, planet.color2);
  body.addColorStop(1, '#0a0e1e');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();

  // Surface detail clipped to the disc, per world kind.
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  if (planet.kind === 'gas' || planet.kind === 'desert') {
    for (let i = -3; i <= 3; i += 1) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      ctx.ellipse(x, y + i * r * 0.27, r * 1.05, r * 0.13, 0.06 * i, 0, Math.PI * 2);
      ctx.fill();
    }
    if (planet.kind === 'gas') {
      ctx.fillStyle = 'rgba(255,150,110,0.75)';
      ctx.beginPath(); ctx.ellipse(x + r * 0.32, y + r * 0.28, r * 0.3, r * 0.16, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (planet.kind === 'lava') {
    ctx.strokeStyle = 'rgba(255,190,80,0.9)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 7; i += 1) {
      const a = i * 0.9 + 0.4;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * 0.15, y + Math.sin(a) * r * 0.15);
      ctx.quadraticCurveTo(
        x + Math.cos(a + 0.5) * r * 0.55, y + Math.sin(a + 0.5) * r * 0.55,
        x + Math.cos(a + 0.25) * r * 0.95, y + Math.sin(a + 0.25) * r * 0.95,
      );
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,220,140,0.95)';
    ctx.beginPath(); ctx.arc(x - r * 0.2, y - r * 0.1, r * 0.16, 0, Math.PI * 2); ctx.fill();
  } else if (planet.kind === 'ocean') {
    ctx.fillStyle = 'rgba(90,220,170,0.5)';
    for (let i = 0; i < 6; i += 1) {
      const a = i * 1.13 + 0.7;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.45, r * 0.3, r * 0.16, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 5; i += 1) {
      ctx.beginPath();
      ctx.ellipse(x - r * 0.5 + i * r * 0.26, y - r * 0.55 + (i % 2) * r * 0.5, r * 0.24, r * 0.07, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (planet.kind === 'crystal') {
    ctx.fillStyle = 'rgba(220,190,255,0.85)';
    for (let i = 0; i < 8; i += 1) {
      const a = i * 0.79 + 0.3;
      const cx = x + Math.cos(a) * r * 0.55;
      const cy = y + Math.sin(a) * r * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.22); ctx.lineTo(cx + r * 0.1, cy + r * 0.12); ctx.lineTo(cx - r * 0.1, cy + r * 0.12);
      ctx.closePath(); ctx.fill();
    }
    // The Monolith itself.
    ctx.fillStyle = '#0c0c18';
    ctx.fillRect(x - 5, y - r * 0.72, 10, r * 0.85);
    ctx.fillStyle = '#c89af0';
    ctx.fillRect(x - 1.5, y - r * 0.66, 3, r * 0.6);
  } else {
    // Rocky / ice: craters and facets.
    for (let i = 0; i < 9; i += 1) {
      const a = i * 2.4 + planet.radius;
      const cx = x + Math.cos(a) * r * (0.25 + (i % 3) * 0.24);
      const cy = y + Math.sin(a) * r * (0.22 + (i % 4) * 0.18);
      ctx.fillStyle = planet.kind === 'ice' ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.arc(cx, cy, r * (0.07 + (i % 3) * 0.035), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, r * (0.07 + (i % 3) * 0.035), Math.PI, Math.PI * 1.7); ctx.stroke();
    }
    if (planet.kind === 'ice') {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.ellipse(x, y - r * 0.82, r * 0.5, r * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Terminator shadow.
  const shade = ctx.createLinearGradient(x - r, y, x + r, y);
  shade.addColorStop(0, 'transparent');
  shade.addColorStop(0.78, 'rgba(0,0,10,0.25)');
  shade.addColorStop(1, 'rgba(0,0,10,0.72)');
  ctx.fillStyle = shade;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();

  if (planet.kind === 'ringed') {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(-0.32);
    for (let i = 0; i < 4; i += 1) {
      ctx.strokeStyle = `rgba(232, 200, 140, ${0.65 - i * 0.12})`;
      ctx.lineWidth = 7 - i;
      ctx.beginPath(); ctx.ellipse(0, 0, r * (1.55 + i * 0.22), r * (0.42 + i * 0.06), 0, 0, Math.PI); ctx.stroke();
    }
    ctx.restore();
  }

  // Orbit ring + name plate + status.
  ctx.strokeStyle = planet.charted ? 'rgba(122,232,255,0.35)' : 'rgba(255,210,122,0.4)';
  ctx.setLineDash([5, 7]);
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(x, y, r + 17, world.time * 0.12, world.time * 0.12 + Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  const label = planet.charted ? `✓ ${planet.name}` : planet.name;
  const w = ctx.measureText(label).width + 86;
  panel(ctx, x - w / 2, y + r + 24, w, 24, 0.72);
  text(ctx, label, x, y + r + 36, 13.5, planet.charted ? '#7ae8ff' : '#ffe2a8', 'center', 800);
  if (!planet.charted) {
    const d = Math.round(Math.hypot(world.ship.x - planet.x, world.ship.y - planet.y));
    text(ctx, `${d}m · +${planet.credits} CR`, x, y + r + 60, 11, '#9fc0e8', 'center', 700, MONO);
  }
}

function drawStation(ctx, world, cam) {
  const st = currentSystem(world).def.station;
  const x = st.x - cam.x;
  const y = st.y - cam.y;
  const glow = ctx.createRadialGradient(x, y, 10, x, y, 170);
  glow.addColorStop(0, 'rgba(159,232,168,0.35)');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 170, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  // Docking ring, slowly turning.
  ctx.save();
  ctx.rotate(world.time * 0.14);
  ctx.strokeStyle = '#9fe8a8';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(159,232,168,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 64, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 6; i += 1) {
    ctx.rotate(Math.PI / 3);
    ctx.fillStyle = '#cfe3ff';
    ctx.fillRect(44, -5, 18, 10);
    ctx.fillStyle = i % 2 ? '#ffd27a' : '#7ae8ff';
    ctx.beginPath(); ctx.arc(58, 0, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Hub and spokes.
  ctx.strokeStyle = '#8fb8e8';
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i += 1) {
    const a = i * (Math.PI * 2 / 3) + 0.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 50, Math.sin(a) * 50); ctx.stroke();
  }
  const hub = ctx.createRadialGradient(-6, -6, 2, 0, 0, 24);
  hub.addColorStop(0, '#ffffff');
  hub.addColorStop(0.5, '#9fc0e8');
  hub.addColorStop(1, '#33507a');
  ctx.fillStyle = hub;
  ctx.beginPath(); ctx.arc(0, 0, 23, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0a2a1a';
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#9fe8a8';
  ctx.font = `800 13px ${MONO}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('H', 0, 1);
  // Blinking beacon.
  if (Math.sin(world.time * 4) > 0) {
    ctx.fillStyle = '#ff5c4a';
    ctx.beginPath(); ctx.arc(0, -30, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  panel(ctx, x - 92, y + 76, 184, 24, 0.72);
  text(ctx, `⚓ ${st.name}`, x, y + 88, 13.5, '#c8ffd2', 'center', 800);
}

function drawGate(ctx, world, gate, cam) {
  const x = gate.x - cam.x;
  const y = gate.y - cam.y;
  const glow = ctx.createRadialGradient(x, y, 6, x, y, 150);
  glow.addColorStop(0, 'rgba(200,154,240,0.5)');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 150, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  for (let i = 0; i < 3; i += 1) {
    ctx.save();
    ctx.rotate(world.time * (0.5 - i * 0.16) * (i % 2 ? -1 : 1));
    ctx.strokeStyle = ['#c89af0', '#7ae8ff', '#ffd27a'][i];
    ctx.lineWidth = 4 - i * 0.7;
    ctx.setLineDash([26, 14]);
    ctx.beginPath(); ctx.arc(0, 0, 58 - i * 13, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  ctx.setLineDash([]);
  const core = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
  core.addColorStop(0, 'rgba(255,255,255,0.95)');
  core.addColorStop(0.4, 'rgba(200,154,240,0.65)');
  core.addColorStop(1, 'transparent');
  ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  panel(ctx, x - 104, y + 72, 208, 24, 0.72);
  text(ctx, `◎ WARP GATE → ${gate.label}`, x, y + 84, 12.5, '#e3ccff', 'center', 800);
}

function drawAsteroid(ctx, a, cam, time) {
  const x = a.x - cam.x;
  const y = a.y - cam.y;
  if (x < -90 || y < -90 || x > VIEW.width + 90 || y > VIEW.height + 90) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a.rot);
  ctx.beginPath();
  for (let i = 0; i < 9; i += 1) {
    const ang = (i / 9) * Math.PI * 2;
    const rr = a.r * (0.74 + 0.3 * Math.abs(Math.sin(a.seed + i * 2.7)));
    const px = Math.cos(ang) * rr;
    const py = Math.sin(ang) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(-a.r * 0.3, -a.r * 0.3, 2, 0, 0, a.r * 1.15);
  g.addColorStop(0, '#9a8a7a');
  g.addColorStop(0.6, '#5c5044');
  g.addColorStop(1, '#241e18');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(220,200,170,0.4)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.arc(a.r * 0.25, a.r * 0.1, a.r * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-a.r * 0.3, -a.r * 0.25, a.r * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (a.rich && a.amount > 0) {
    const info = RESOURCE_INFO[a.resource];
    const pulse = 0.6 + 0.4 * Math.sin(time * 3.4 + a.seed);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = info.color;
    for (let i = 0; i < 4; i += 1) {
      const ang = a.seed + i * 1.7;
      const cx = x + Math.cos(ang) * a.r * 0.45;
      const cy = y + Math.sin(ang) * a.r * 0.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 6); ctx.lineTo(cx + 4, cy); ctx.lineTo(cx, cy + 6); ctx.lineTo(cx - 4, cy);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    text(ctx, `${info.name.split(' ')[1] || info.name} ×${a.amount}`, x, y + a.r + 13, 10.5, info.color, 'center', 800, MONO);
  }
}

function drawDrone(ctx, world, drone, cam) {
  if (drone.hull <= 0) return;
  const x = drone.x - cam.x;
  const y = drone.y - cam.y;
  if (x < -80 || y < -80 || x > VIEW.width + 80 || y > VIEW.height + 80) return;
  const hunting = drone.state === 'hunt';
  ctx.save();
  ctx.translate(x, y);
  // Sensor cone toward the ship when hunting.
  if (hunting) {
    ctx.save();
    ctx.rotate(drone.angle);
    const cone = ctx.createLinearGradient(0, 0, 190, 0);
    cone.addColorStop(0, 'rgba(255,92,74,0.28)');
    cone.addColorStop(1, 'transparent');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(190, -52); ctx.lineTo(190, 52);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.rotate(drone.angle);
  ctx.fillStyle = '#3a1420';
  ctx.strokeStyle = hunting ? '#ff5c4a' : '#c85a4a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(-6, -15); ctx.lineTo(-16, -22); ctx.lineTo(-11, 0);
  ctx.lineTo(-16, 22); ctx.lineTo(-6, 15);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff8a6a';
  ctx.beginPath(); ctx.arc(4, 0, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(6, 0, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Name + state + hull pips.
  const label = hunting ? '⚠ PIRATE DRONE — HUNTING' : 'pirate drone · patrol';
  text(ctx, label, x, y - 34, 11, hunting ? '#ff9a7a' : '#c8a898', 'center', 800, MONO);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(x - 22, y - 26, 44, 4);
  ctx.fillStyle = '#ff5c4a';
  ctx.fillRect(x - 22, y - 26, 44 * Math.max(0, drone.hull / 30), 4);
}

function drawShip(ctx, world, cam) {
  const ship = world.ship;
  const x = ship.x - cam.x;
  const y = ship.y - cam.y;
  // Engine glow.
  if (ship.thrusting) {
    const flameLen = ship.boosting ? 58 : 36;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle);
    const flicker = 0.85 + Math.random() * 0.3;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flameLen * flicker, 0);
    flame.addColorStop(0, 'rgba(255,255,255,0.95)');
    flame.addColorStop(0.3, ship.boosting ? 'rgba(122,232,255,0.85)' : 'rgba(255,176,74,0.9)');
    flame.addColorStop(1, 'transparent');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, -6);
    ctx.lineTo(-14 - flameLen * flicker, 0);
    ctx.lineTo(-13, 6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  ctx.scale(1.32, 1.32);
  if (ship.hurtT > 0) { ctx.shadowColor = '#ff5c4a'; ctx.shadowBlur = 22; }
  // Wings.
  ctx.fillStyle = '#2a4a7a';
  ctx.strokeStyle = '#7ab8ff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-4, -6); ctx.lineTo(-18, -24); ctx.lineTo(-8, -25); ctx.lineTo(4, -9);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-4, 6); ctx.lineTo(-18, 24); ctx.lineTo(-8, 25); ctx.lineTo(4, 9);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Hull.
  const hull = ctx.createLinearGradient(-16, 0, 24, 0);
  hull.addColorStop(0, '#5c7ea8');
  hull.addColorStop(0.55, '#dbe9ff');
  hull.addColorStop(1, '#8fb8e8');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(26, 0); ctx.lineTo(8, -9); ctx.lineTo(-14, -8); ctx.lineTo(-18, 0);
  ctx.lineTo(-14, 8); ctx.lineTo(8, 9);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Stripe + canopy + blinking nav lights.
  ctx.fillStyle = '#e07a2e';
  ctx.fillRect(-12, -2.4, 26, 4.8);
  ctx.fillStyle = '#123a5c';
  ctx.beginPath(); ctx.ellipse(11, 0, 8, 4.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(160,225,255,0.9)';
  ctx.beginPath(); ctx.ellipse(13, -1.2, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
  if (Math.sin(world.time * 5) > 0) {
    ctx.fillStyle = '#ff5c4a';
    ctx.beginPath(); ctx.arc(-16, -23, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5ce88a';
    ctx.beginPath(); ctx.arc(-16, 23, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  text(ctx, 'MERIDIAN’S WAKE', x, y + 38, 10.5, 'rgba(190,220,255,0.85)', 'center', 800, MONO);
}

function drawScanBeam(ctx, world, cam) {
  if (!world.scanning) return;
  const sys = currentSystem(world);
  const planet = sys.planets.find((p) => p.id === world.scanning);
  if (!planet) return;
  const sx = world.ship.x - cam.x;
  const sy = world.ship.y - cam.y;
  const px = planet.x - cam.x;
  const py = planet.y - cam.y;
  ctx.strokeStyle = 'rgba(122,232,255,0.75)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.lineDashOffset = -world.time * 60;
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(px, py); ctx.stroke();
  ctx.setLineDash([]);
  // Expanding scan rings on the planet.
  for (let i = 0; i < 3; i += 1) {
    const frac = ((world.time * 0.7 + i / 3) % 1);
    ctx.strokeStyle = `rgba(122,232,255,${0.65 * (1 - frac)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(px, py, planet.radius + 12 + frac * 90, 0, Math.PI * 2); ctx.stroke();
  }
  // Progress arc + percentage.
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(px, py, planet.radius + 30, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#7ae8ff';
  ctx.beginPath();
  ctx.arc(px, py, planet.radius + 30, -Math.PI / 2, -Math.PI / 2 + world.scanProgress * Math.PI * 2);
  ctx.stroke();
  panel(ctx, px - 118, py - planet.radius - 64, 236, 28, 0.85);
  text(ctx, `SCANNING ${planet.name.toUpperCase()} — ${Math.round(world.scanProgress * 100)}%`,
    px, py - planet.radius - 50, 13, '#bdf2ff', 'center', 800, MONO);
}

function drawFlare(ctx, world, cam, view) {
  const flare = currentSystem(world).flare;
  if (!flare.active) return;
  const x = flare.x - cam.x;
  const g = ctx.createLinearGradient(x - 150, 0, x + 150, 0);
  g.addColorStop(0, 'transparent');
  g.addColorStop(0.5, 'rgba(255,140,50,0.4)');
  g.addColorStop(0.72, 'rgba(255,210,110,0.55)');
  g.addColorStop(1, 'transparent');
  ctx.fillStyle = g;
  ctx.fillRect(x - 150, 0, 300, view.height);
  ctx.strokeStyle = 'rgba(255,220,150,0.8)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i += 1) {
    const y = ((i * 173 + world.time * 260) % (view.height + 80)) - 40;
    ctx.beginPath();
    ctx.moveTo(x - 60 + Math.sin(i * 3 + world.time * 4) * 26, y);
    ctx.quadraticCurveTo(x, y + 26, x + 56, y + 52);
    ctx.stroke();
  }
  text(ctx, '☀ FLARE FRONT', x, 86, 13, '#ffdca8', 'center', 800, MONO);
}

function drawObjectiveArrow(ctx, world, cam, view) {
  const obj = objective(world);
  if (!obj.here || obj.x === undefined) return;
  const sx = obj.x - cam.x;
  const sy = obj.y - cam.y;
  if (sx > 60 && sx < view.width - 60 && sy > 60 && sy < view.height - 60) {
    // On-screen diamond marker.
    ctx.save();
    ctx.translate(sx, sy - 74);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#ffd27a';
    ctx.fillRect(-6, -6, 12, 12);
    ctx.restore();
    return;
  }
  const cx = view.width / 2;
  const cy = view.height / 2;
  const angle = Math.atan2(sy - cy, sx - cx);
  const ex = Math.max(46, Math.min(view.width - 46, cx + Math.cos(angle) * (view.width / 2 - 60)));
  const ey = Math.max(96, Math.min(view.height - 70, cy + Math.sin(angle) * (view.height / 2 - 90)));
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(angle);
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.moveTo(16, 0); ctx.lineTo(-8, -10); ctx.lineTo(-3, 0); ctx.lineTo(-8, 10);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  const d = Math.round(Math.hypot(world.ship.x - obj.x, world.ship.y - obj.y));
  text(ctx, `${d}m`, ex, ey + 24, 11.5, '#ffd27a', 'center', 800, MONO);
}

function drawMinimap(ctx, world, x, y, w, h) {
  const sys = currentSystem(world);
  panel(ctx, x, y, w, h, 0.82);
  text(ctx, `CHART — ${sys.def.name}`, x + 12, y + 16, 11.5, '#9fc0e8', 'left', 800, MONO);
  const mx = x + 10; const my = y + 28; const mw = w - 20; const mh = h - 40;
  ctx.fillStyle = 'rgba(10,20,46,0.9)';
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 5); ctx.fill();
  const px = (wx) => mx + (wx / WORLD.width) * mw;
  const py = (wy) => my + (wy / WORLD.height) * mh;
  for (const veil of sys.veils) {
    ctx.fillStyle = sys.def.nebula[0] + '88';
    ctx.beginPath();
    ctx.ellipse(px(veil.x), py(veil.y), (veil.r / WORLD.width) * mw, (veil.r / WORLD.height) * mh, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = sys.def.starColor;
  ctx.beginPath(); ctx.arc(px(sys.def.starX), py(sys.def.starY), 5, 0, Math.PI * 2); ctx.fill();
  for (const p of sys.planets) {
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(px(p.x), py(p.y), 5.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = p.charted ? '#7ae8ff' : '#ffd27a';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(px(p.x), py(p.y), 7.6, 0, Math.PI * 2); ctx.stroke();
    if (!p.charted) {
      ctx.strokeStyle = 'rgba(255,210,122,0.55)';
      ctx.beginPath(); ctx.arc(px(p.x), py(p.y), 10.5 + Math.sin(world.time * 3) * 1.6, 0, Math.PI * 2); ctx.stroke();
    }
    text(ctx, p.name.split(' ').pop(), px(p.x), py(p.y) - 15, 9, p.charted ? '#7ae8ff' : '#ffe2a8', 'center', 800, MONO);
  }
  const st = sys.def.station;
  ctx.fillStyle = '#9fe8a8';
  ctx.fillRect(px(st.x) - 3.5, py(st.y) - 3.5, 7, 7);
  for (const gate of sys.def.gates) {
    ctx.strokeStyle = '#c89af0';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px(gate.x), py(gate.y), 5, 0, Math.PI * 2); ctx.stroke();
  }
  for (const drone of sys.drones) {
    if (drone.hull <= 0) continue;
    ctx.fillStyle = '#ff5c4a';
    ctx.beginPath(); ctx.arc(px(drone.x), py(drone.y), 3, 0, Math.PI * 2); ctx.fill();
  }
  if (sys.flare.active) {
    ctx.fillStyle = 'rgba(255,170,80,0.5)';
    ctx.fillRect(px(sys.flare.x) - 4, my, 8, mh);
  }
  // Ship blip with heading tick.
  const sx = px(world.ship.x);
  const sy = py(world.ship.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(sx, sy, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx + Math.cos(world.ship.angle) * 11, sy + Math.sin(world.ship.angle) * 11);
  ctx.stroke();
}

function drawHud(ctx, world, view) {
  const ship = world.ship;
  const sys = currentSystem(world);
  const obj = objective(world);

  // Top bar: title, system, sol clock, credits, cores.
  panel(ctx, 12, 10, view.width - 24, 46, 0.82);
  text(ctx, 'VOID CARTOGRAPHER', 26, 33, 19, '#ffffff', 'left', 900);
  text(ctx, sys.def.name, 252, 33, 13, '#c89af0', 'left', 800, MONO);
  text(ctx, `☀ SOL ${solOf(world)}/${MISSION_SOLS}`, view.width / 2 - 150, 26, 14, '#ffd27a', 'center', 800, MONO);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.beginPath(); ctx.roundRect(view.width / 2 - 210, 40, 120, 6, 3); ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath(); ctx.roundRect(view.width / 2 - 210, 40, 120 * solFrac(world), 6, 3); ctx.fill();
  text(ctx, `◈ DATA CORES ${world.cores}/${TOTAL_WORLDS}`, view.width / 2 + 30, 33, 14, '#7ae8ff', 'center', 800, MONO);
  text(ctx, `WORLDS ${world.charted}/${TOTAL_WORLDS}`, view.width / 2 + 190, 33, 14, '#dbe9ff', 'center', 800, MONO);
  text(ctx, `${world.credits} CR`, view.width - 26, 33, 17, '#ffd27a', 'right', 900, MONO);

  // Objective banner under the top bar.
  const objW = Math.min(640, obj.text.length * 9.4 + 44);
  panel(ctx, view.width / 2 - objW / 2, 64, objW, 30, 0.85);
  text(ctx, `◆ ${obj.text}`, view.width / 2, 79, 14.5, '#ffe2a8', 'center', 800, MONO);

  // Left gauges.
  panel(ctx, 12, 104, 268, 172, 0.82);
  text(ctx, 'MERIDIAN’S WAKE — SYSTEMS', 24, 120, 11.5, '#9fc0e8', 'left', 800, MONO);
  gauge(ctx, 24, 134, 244, 'HULL', ship.hull, hullMax(world), '#5ce88a');
  gauge(ctx, 24, 158, 244, 'FUEL', ship.fuel, 100, '#ffb04a');
  gauge(ctx, 24, 182, 244, 'OXY', ship.oxygen, 100, '#7ae8ff');
  gauge(ctx, 24, 206, 244, 'CARGO', cargoUsed(world), cargoMax(world), '#c89af0');
  const speed = Math.round(Math.hypot(ship.vx, ship.vy));
  text(ctx, `VEL ${speed} m/s${ship.boosting ? '  ·  BOOST' : ''}   SCAN RNG ${Math.round(scanRange(world))}m`,
    24, 238, 11, '#9fc0e8', 'left', 700, MONO);
  // Upgrade pips.
  UPGRADES.forEach((up, i) => {
    const ux = 24 + i * 64;
    text(ctx, up.id.slice(0, 4).toUpperCase(), ux, 266, 9.5, '#7a9ac8', 'left', 800, MONO);
    for (let lvl = 0; lvl < 3; lvl += 1) {
      ctx.fillStyle = lvl < world.upgrades[up.id] ? '#ffd27a' : 'rgba(255,255,255,0.18)';
      ctx.fillRect(ux + lvl * 11, 252, 8, 5);
    }
  });

  // Right column: minimap, cargo manifest, system checklist.
  drawMinimap(ctx, world, view.width - 252, 104, 240, 168);
  panel(ctx, view.width - 252, 280, 240, 118, 0.82);
  text(ctx, 'CARGO MANIFEST', view.width - 240, 296, 11.5, '#9fc0e8', 'left', 800, MONO);
  Object.entries(RESOURCE_INFO).forEach(([key, info], i) => {
    const ry = 318 + i * 24;
    ctx.fillStyle = info.color;
    ctx.beginPath();
    ctx.moveTo(view.width - 232, ry - 6); ctx.lineTo(view.width - 226, ry);
    ctx.lineTo(view.width - 232, ry + 6); ctx.lineTo(view.width - 238, ry);
    ctx.closePath(); ctx.fill();
    text(ctx, info.name, view.width - 218, ry, 12.5, '#dbe9ff', 'left', 700);
    text(ctx, `×${world.cargo[key]}  ·  ${info.price} CR`, view.width - 24, ry, 12, info.color, 'right', 800, MONO);
  });
  text(ctx, `HOLD ${cargoUsed(world)}/${cargoMax(world)} — sell at any station`,
    view.width - 240, 388, 10.5, '#7a9ac8', 'left', 700, MONO);

  panel(ctx, view.width - 252, 406, 240, 242, 0.82);
  text(ctx, 'SURVEY CHECKLIST', view.width - 240, 422, 11.5, '#9fc0e8', 'left', 800, MONO);
  let row = 0;
  world.systems.forEach((s, si) => {
    text(ctx, s.def.name, view.width - 240, 442 + row * 17, 10.5,
      si === world.systemIndex ? '#c89af0' : '#7a9ac8', 'left', 800, MONO);
    row += 1;
    for (const p of s.planets) {
      text(ctx, p.charted ? '✓' : '○', view.width - 232, 442 + row * 17, 12,
        p.charted ? '#7ae8ff' : '#ffd27a', 'left', 800);
      text(ctx, p.name, view.width - 214, 442 + row * 17, 11.5,
        p.charted ? '#7ae8ff' : '#dbe9ff', 'left', 600);
      row += 1;
    }
  });

  // Bottom-left discovery log.
  const logH = 26 + world.log.length * 19;
  panel(ctx, 12, view.height - logH - 44, 430, logH, 0.8);
  text(ctx, 'DISCOVERY LOG', 24, view.height - logH - 28, 11, '#9fc0e8', 'left', 800, MONO);
  world.log.forEach((entry, i) => {
    ctx.globalAlpha = 1 - i * 0.11;
    text(ctx, `› ${entry.text}`, 24, view.height - logH - 6 + i * 19, 12, entry.color, 'left', 600);
  });
  ctx.globalAlpha = 1;

  // Bottom control strip.
  panel(ctx, 12, view.height - 36, view.width - 24, 26, 0.82);
  text(ctx,
    'WASD / ←↑→↓ thrust   ·   SHIFT boost   ·   HOLD SPACE scan   ·   E dock / warp / harvest   ·   CLICK or J blaster   ·   M star chart   ·   P pause',
    view.width / 2, view.height - 23, 12.5, '#bcd6ff', 'center', 700, MONO);

  // Context prompt.
  if (world.near && world.screen === SCREEN.PLAY) {
    const label = world.near.label;
    const w = label.length * 9.6 + 40;
    panel(ctx, view.width / 2 - w / 2, view.height - 92, w, 34, 0.9);
    text(ctx, label, view.width / 2, view.height - 75, 15, '#ffffff', 'center', 800, MONO);
  }

  // Centre alert.
  if (world.alertT > 0 && world.alert) {
    ctx.globalAlpha = Math.min(1, world.alertT);
    const w = world.alert.length * 11.4 + 56;
    panel(ctx, view.width / 2 - w / 2, 106, w, 38, 0.88);
    text(ctx, world.alert, view.width / 2, 125, 17, '#ffe2a8', 'center', 900, MONO);
    ctx.globalAlpha = 1;
  }
  if (world.paused) {
    text(ctx, '❚❚ PAUSED — P to resume', view.width / 2, view.height / 2, 26, '#ffffff', 'center', 900);
  }
}

function drawChart(ctx, world, view) {
  ctx.fillStyle = 'rgba(3,5,14,0.88)';
  ctx.fillRect(0, 0, view.width, view.height);
  text(ctx, 'STAR CHART — THE THREE SYSTEMS', view.width / 2, 54, 27, '#ffffff', 'center', 900);
  text(ctx, `Charted ${world.charted}/${TOTAL_WORLDS} worlds · ${world.cores} data cores · Sol ${solOf(world)}/${MISSION_SOLS} · M to close`,
    view.width / 2, 86, 14, '#9fc0e8', 'center', 700, MONO);
  const centres = [
    { x: view.width * 0.22, y: view.height * 0.56 },
    { x: view.width * 0.5, y: view.height * 0.44 },
    { x: view.width * 0.78, y: view.height * 0.56 },
  ];
  // Warp lanes.
  ctx.strokeStyle = 'rgba(200,154,240,0.65)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([9, 8]);
  ctx.lineDashOffset = -world.time * 26;
  ctx.beginPath(); ctx.moveTo(centres[0].x, centres[0].y); ctx.lineTo(centres[1].x, centres[1].y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(centres[1].x, centres[1].y); ctx.lineTo(centres[2].x, centres[2].y); ctx.stroke();
  ctx.setLineDash([]);
  text(ctx, 'WARP LANE', (centres[0].x + centres[1].x) / 2, (centres[0].y + centres[1].y) / 2 - 16, 11, '#c89af0', 'center', 800, MONO);
  text(ctx, 'WARP LANE', (centres[1].x + centres[2].x) / 2, (centres[1].y + centres[2].y) / 2 - 16, 11, '#c89af0', 'center', 800, MONO);

  world.systems.forEach((sys, si) => {
    const c = centres[si];
    const here = si === world.systemIndex;
    panel(ctx, c.x - 168, c.y - 196, 336, 392, here ? 0.92 : 0.78);
    if (here) {
      ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.roundRect(c.x - 168, c.y - 196, 336, 392, 8); ctx.stroke();
      text(ctx, '▲ YOU ARE HERE', c.x, c.y - 212, 13, '#ffd27a', 'center', 900, MONO);
    }
    text(ctx, sys.def.name, c.x, c.y - 172, 18, '#ffffff', 'center', 900);
    text(ctx, `star ${sys.def.star} · ${sys.def.hazard}`, c.x, c.y - 148, 11, '#9fc0e8', 'center', 600);
    // Mini system map inside the card.
    const mx = c.x - 148; const my = c.y - 132; const mw = 296; const mh = 200;
    ctx.fillStyle = 'rgba(10,20,46,0.9)';
    ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 6); ctx.fill();
    const px = (wx) => mx + (wx / WORLD.width) * mw;
    const py = (wy) => my + (wy / WORLD.height) * mh;
    for (const veil of sys.veils) {
      ctx.fillStyle = sys.def.nebula[0] + '99';
      ctx.beginPath();
      ctx.ellipse(px(veil.x), py(veil.y), (veil.r / WORLD.width) * mw, (veil.r / WORLD.height) * mh, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const sg = ctx.createRadialGradient(px(sys.def.starX), py(sys.def.starY), 2, px(sys.def.starX), py(sys.def.starY), 42);
    sg.addColorStop(0, sys.def.starColor);
    sg.addColorStop(1, 'transparent');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(px(sys.def.starX), py(sys.def.starY), 42, 0, Math.PI * 2); ctx.fill();
    text(ctx, sys.def.star, px(sys.def.starX), py(sys.def.starY) + 26, 10.5, sys.def.starColor, 'center', 800, MONO);
    for (const p of sys.planets) {
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(px(p.x), py(p.y), 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = p.charted ? '#7ae8ff' : '#ffd27a';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px(p.x), py(p.y), 12.5, 0, Math.PI * 2); ctx.stroke();
      text(ctx, `${p.charted ? '✓ ' : ''}${p.name}`, px(p.x), py(p.y) - 22, 10.5,
        p.charted ? '#7ae8ff' : '#ffe2a8', 'center', 700);
    }
    ctx.fillStyle = '#9fe8a8';
    ctx.fillRect(px(sys.def.station.x) - 4, py(sys.def.station.y) - 4, 8, 8);
    text(ctx, sys.def.station.name, px(sys.def.station.x), py(sys.def.station.y) + 18, 10, '#9fe8a8', 'center', 700);
    for (const gate of sys.def.gates) {
      ctx.strokeStyle = '#c89af0'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px(gate.x), py(gate.y), 7, 0, Math.PI * 2); ctx.stroke();
    }
    if (here) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(px(world.ship.x), py(world.ship.y), 4.5, 0, Math.PI * 2); ctx.fill();
    }
    // Checklist under the mini map.
    sys.planets.forEach((p, i) => {
      const ry = c.y + 92 + i * 26;
      text(ctx, p.charted ? '✓ CHARTED' : `○ +${p.credits} CR`, c.x - 148, ry, 11.5,
        p.charted ? '#7ae8ff' : '#ffd27a', 'left', 800, MONO);
      text(ctx, p.name, c.x - 30, ry, 13, '#dbe9ff', 'left', 700);
    });
    text(ctx, `⚓ ${sys.def.station.name} — dock, refuel, upgrade`, c.x, c.y + 176, 11.5, '#9fe8a8', 'center', 700);
  });
}

function drawDock(ctx, world, view) {
  ctx.fillStyle = 'rgba(3,8,10,0.72)';
  ctx.fillRect(0, 0, view.width, view.height);
  const w = 760; const h = 520;
  const x = view.width / 2 - w / 2;
  const y = view.height / 2 - h / 2;
  panel(ctx, x, y, w, h, 0.94);
  text(ctx, `⚓ ${world.dockedAt || 'STATION'} — DRYDOCK & OUTFITTER`, view.width / 2, y + 40, 24, '#ffffff', 'center', 900);
  text(ctx, `Cargo sold · tanks full · hull patched · oxygen topped · balance ${world.credits} CR · Sol ${solOf(world)}/${MISSION_SOLS}`,
    view.width / 2, y + 72, 13.5, '#9fe8a8', 'center', 700, MONO);
  gauge(ctx, x + 40, y + 96, 320, 'HULL', world.ship.hull, hullMax(world), '#5ce88a');
  gauge(ctx, x + 400, y + 96, 320, 'FUEL', world.ship.fuel, 100, '#ffb04a');
  gauge(ctx, x + 40, y + 124, 320, 'OXY', world.ship.oxygen, 100, '#7ae8ff');
  gauge(ctx, x + 400, y + 124, 320, 'CARGO', cargoUsed(world), cargoMax(world), '#c89af0');

  UPGRADES.forEach((up, i) => {
    const level = world.upgrades[up.id];
    const cost = level >= 3 ? null : up.base * (level + 1);
    const ry = y + 176 + i * 66;
    panel(ctx, x + 40, ry, w - 80, 56, 0.85);
    text(ctx, up.key, x + 68, ry + 28, 20, '#ffd27a', 'center', 900, MONO);
    text(ctx, `${up.name}  ${'◆'.repeat(level)}${'◇'.repeat(3 - level)}  Mk ${level}/3`,
      x + 104, ry + 19, 16, '#ffffff', 'left', 800);
    text(ctx, up.blurb, x + 104, ry + 40, 12.5, '#9fc0e8', 'left', 600);
    text(ctx, cost === null ? 'MAXED' : `${cost} CR`,
      x + w - 64, ry + 28, 16, cost !== null && world.credits >= cost ? '#ffd27a' : '#ff9a7a', 'right', 900, MONO);
  });
  text(ctx, 'Press 1–4 to install an upgrade   ·   E or ENTER to undock and fly',
    view.width / 2, y + h - 30, 14.5, '#bcd6ff', 'center', 800, MONO);
}

function drawTitle(ctx, world, view) {
  ctx.fillStyle = 'rgba(3,5,14,0.55)';
  ctx.fillRect(0, 0, view.width, view.height);
  const w = 820; const h = 560;
  const x = view.width / 2 - w / 2;
  const y = view.height / 2 - h / 2;
  panel(ctx, x, y, w, h, 0.92);
  text(ctx, 'VOID CARTOGRAPHER', view.width / 2, y + 62, 46, '#ffffff', 'center', 900);
  text(ctx, 'Chart nine worlds across three star systems. Come home by Sol 14.',
    view.width / 2, y + 104, 17, '#bcd6ff', 'center', 600);
  const lines = [
    ['◆  EXPLORE', 'The Far Belt, Ember Reach and the Silent Deep, joined by warp gates.'],
    ['◈  SCAN', 'Hold SPACE beside a world to chart it and claim its data core.'],
    ['⛏  HARVEST', 'Mine ore, ice and xenocrystal from glowing asteroids; sell at stations.'],
    ['⚠  SURVIVE', 'Pirate drones, flare fronts, radiation veils, thin oxygen, thinner fuel.'],
    ['⚙  UPGRADE', 'Dock to refuel, repair, and fit engine, scanner, cargo and plating.'],
  ];
  lines.forEach(([head, body], i) => {
    const ry = y + 152 + i * 44;
    text(ctx, head, x + 70, ry, 15, '#ffd27a', 'left', 900, MONO);
    text(ctx, body, x + 210, ry, 14.5, '#dbe9ff', 'left', 600);
  });
  panel(ctx, x + 70, y + 382, w - 140, 62, 0.85);
  text(ctx, 'WASD thrust · SHIFT boost · SPACE scan · E interact · CLICK blaster · M chart',
    view.width / 2, y + 413, 14.5, '#bcd6ff', 'center', 800, MONO);
  const pulse = 0.72 + 0.28 * Math.sin(world.time * 3.4);
  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS ENTER OR CLICK TO LAUNCH', view.width / 2, y + 496, 22, '#ffd27a', 'center', 900, MONO);
  ctx.globalAlpha = 1;
}

function drawEnd(ctx, world, view) {
  ctx.fillStyle = world.won ? 'rgba(8,20,8,0.62)' : 'rgba(20,4,6,0.68)';
  ctx.fillRect(0, 0, view.width, view.height);
  const w = 780; const h = 520;
  const x = view.width / 2 - w / 2;
  const y = view.height / 2 - h / 2;
  panel(ctx, x, y, w, h, 0.94);
  text(ctx, world.won ? '★ SURVEY COMPLETE ★' : '✕ THE CHART ENDS HERE',
    view.width / 2, y + 58, 38, world.won ? '#ffd27a' : '#ff9a7a', 'center', 900);
  // Wrap the reason.
  const words = world.endReason.split(' ');
  const wrapped = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).length > 62) { wrapped.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) wrapped.push(line);
  wrapped.forEach((l, i) => text(ctx, l, view.width / 2, y + 104 + i * 24, 15.5, '#dbe9ff', 'center', 600));
  const stats = [
    ['Worlds charted', `${world.charted}/${TOTAL_WORLDS}`],
    ['Data cores recovered', `${world.cores}`],
    ['Credits in hand', `${world.credits} CR`],
    ['Pirate drones destroyed', `${world.kills}`],
    ['Resources harvested', `${world.harvested} units`],
    ['Warp jumps', `${world.warps}`],
    ['Finished on', `Sol ${solOf(world)} of ${MISSION_SOLS}`],
    ['Hull remaining', `${Math.max(0, Math.round(world.ship.hull))}/${hullMax(world)}`],
  ];
  stats.forEach(([label, value], i) => {
    const col = i % 2;
    const rowI = Math.floor(i / 2);
    const sx = x + 80 + col * 360;
    const sy = y + 196 + rowI * 40;
    text(ctx, label, sx, sy, 13.5, '#9fc0e8', 'left', 600);
    text(ctx, value, sx + 300, sy, 15, '#ffffff', 'right', 900, MONO);
  });
  text(ctx, `FINAL SCORE  ${world.score.toLocaleString('en-US')}`,
    view.width / 2, y + 386, 27, '#ffd27a', 'center', 900, MONO);
  // Star rating.
  const stars = world.won ? (world.score > 15000 ? 3 : world.score > 12000 ? 2 : 1) : (world.charted >= 6 ? 1 : 0);
  text(ctx, '★'.repeat(stars) + '☆'.repeat(3 - stars), view.width / 2, y + 428, 30, '#ffd27a', 'center', 900);
  text(ctx, 'PRESS R OR ENTER TO FLY AGAIN', view.width / 2, y + 476, 16, '#bcd6ff', 'center', 800, MONO);
}

export function render(ctx, world, view = VIEW) {
  const cam = cameraFor(world, view);
  ctx.save();
  if (world.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawBackdrop(ctx, world, view, cam);
  drawStar(ctx, world, cam);
  const sys = currentSystem(world);
  for (const gate of sys.def.gates) drawGate(ctx, world, gate, cam);
  drawStation(ctx, world, cam);
  for (const planet of sys.planets) drawPlanet(ctx, world, planet, cam);
  for (const a of sys.asteroids) drawAsteroid(ctx, a, cam, world.time);
  drawFlare(ctx, world, cam, view);
  // Bolts.
  for (const bolt of world.bolts) {
    const bx = bolt.x - cam.x;
    const by = bolt.y - cam.y;
    ctx.strokeStyle = bolt.friendly ? '#7ae8ff' : '#ff7a5c';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx - bolt.vx * 0.028, by - bolt.vy * 0.028);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  for (const drone of sys.drones) drawDrone(ctx, world, drone, cam);
  drawScanBeam(ctx, world, cam);
  drawShip(ctx, world, cam);
  // Particles.
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x - cam.x, p.y - cam.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    text(ctx, f.text, f.x - cam.x, f.y - cam.y, 15, f.color, 'center', 900, MONO);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  if (world.flash > 0) {
    ctx.fillStyle = `rgba(220,190,255,${world.flash * 0.55})`;
    ctx.fillRect(0, 0, view.width, view.height);
  }
  // Low-resource vignette warnings.
  if (world.screen === SCREEN.PLAY && (world.ship.hull < 30 || world.ship.oxygen < 25 || world.ship.fuel < 18)) {
    const pulse = 0.16 + 0.12 * Math.sin(world.time * 6);
    const vg = ctx.createRadialGradient(view.width / 2, view.height / 2, view.height * 0.34, view.width / 2, view.height / 2, view.height * 0.78);
    vg.addColorStop(0, 'transparent');
    vg.addColorStop(1, `rgba(255,60,40,${pulse})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, view.width, view.height);
    const warnings = [];
    if (world.ship.hull < 30) warnings.push('HULL CRITICAL');
    if (world.ship.oxygen < 25) warnings.push('OXYGEN LOW');
    if (world.ship.fuel < 18) warnings.push('FUEL LOW');
    text(ctx, `⚠ ${warnings.join('  ·  ')} ⚠`, view.width / 2, 148, 15, '#ff9a7a', 'center', 900, MONO);
  }

  drawObjectiveArrow(ctx, world, cam, view);
  drawHud(ctx, world, view);
  if (world.screen === SCREEN.CHART) drawChart(ctx, world, view);
  if (world.screen === SCREEN.DOCK) drawDock(ctx, world, view);
  if (world.screen === SCREEN.TITLE) drawTitle(ctx, world, view);
  if (world.screen === SCREEN.END) drawEnd(ctx, world, view);
}
