// The renderer: a pre-painted world layer (grass, asphalt, lake, trees, grandstand —
// painted once per track, so every frame is cheap), then the live layer: skid marks,
// dust, the four cars, speed lines and screen shake. The camera follows the player's
// car and never leaves the world.

import { VIEW, PALETTE, FONT } from './config.js';
import { speedKmh } from './car.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'racing';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'finished';

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Paint the static world once: grass, track, kerbs, lake, windmill, grandstand, trees. */
function paintWorld(track) {
  const pad = 60;
  const w = track.bounds.maxX - track.bounds.minX + pad * 2;
  const h = track.bounds.maxY - track.bounds.minY + pad * 2;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const ox = -track.bounds.minX + pad;
  const oy = -track.bounds.minY + pad;
  ctx.translate(ox, oy);

  // Grass with mown stripes.
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(-pad, -pad, w, h);
  ctx.fillStyle = PALETTE.grassLight;
  for (let y = -pad; y < h; y += 120) ctx.fillRect(-pad, y, w, 60);
  ctx.fillStyle = PALETTE.grassDark;
  for (let x = -pad; x < w; x += 240) ctx.fillRect(x, -pad, 110, h);

  // Heron Lake, with a sandy shore.
  const lake = track.landmarks.lake;
  ctx.fillStyle = PALETTE.sand;
  ctx.beginPath();
  ctx.ellipse(lake.x, lake.y, lake.rx + 16, lake.ry + 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.lake;
  ctx.beginPath();
  ctx.ellipse(lake.x, lake.y, lake.rx, lake.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(lake.x - 40, lake.y - 18, lake.rx * 0.55, lake.ry * 0.4, 0, 0, Math.PI * 2);
  ctx.stroke();

  // The old windmill on the infield: stone tower, capped roof, and four solid
  // sails (tapered blades, not bare lines) so it reads as a windmill at a glance.
  const mill = track.landmarks.windmill;
  ctx.fillStyle = '#b9a58a';
  ctx.beginPath();
  ctx.moveTo(mill.x - 22, mill.y + 30);
  ctx.lineTo(mill.x - 13, mill.y - 34);
  ctx.lineTo(mill.x + 13, mill.y - 34);
  ctx.lineTo(mill.x + 22, mill.y + 30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7a4a2b';
  ctx.beginPath();
  ctx.moveTo(mill.x - 14, mill.y - 34);
  ctx.lineTo(mill.x, mill.y - 58);
  ctx.lineTo(mill.x + 14, mill.y - 34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2ead8';
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 2;
  for (let k = 0; k < 4; k += 1) {
    const a = (k * Math.PI) / 2 + 0.5;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const px = -dy;
    const py = dx;
    ctx.beginPath();
    ctx.moveTo(mill.x + dx * 6 - px * 5, mill.y - 12 + dy * 6 - py * 5);
    ctx.lineTo(mill.x + dx * 46 - px * 9, mill.y - 12 + dy * 46 - py * 9);
    ctx.lineTo(mill.x + dx * 46 + px * 9, mill.y - 12 + dy * 46 + py * 9);
    ctx.lineTo(mill.x + dx * 6 + px * 5, mill.y - 12 + dy * 6 + py * 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // The track: runoff, asphalt, white edges, dashed centre line.
  const pts = track.samples;
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
  };
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.runoff;
  ctx.lineWidth = track.width + 34;
  trace();
  ctx.stroke();
  ctx.strokeStyle = PALETTE.track;
  ctx.lineWidth = track.width;
  trace();
  ctx.stroke();
  // Red-and-white kerbs where the track bends hardest.
  for (let i = 0; i < pts.length; i += 6) {
    if (pts[i].curve < 0.0016) continue;
    const s = pts[i];
    const nx = -Math.sin(s.angle);
    const ny = Math.cos(s.angle);
    const side = s.curve > 0.0022 ? 1 : -1;
    ctx.strokeStyle = (Math.floor(i / 6) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite);
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(s.x + nx * (track.halfWidth + 2) * side, s.y + ny * (track.halfWidth + 2) * side);
    ctx.lineTo(s.x + nx * (track.halfWidth + 2) * side + Math.cos(s.angle) * 26, s.y + ny * (track.halfWidth + 2) * side + Math.sin(s.angle) * 26);
    ctx.stroke();
  }
  ctx.strokeStyle = PALETTE.trackEdge;
  ctx.lineWidth = 4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= pts.length; i += 1) {
      const s = pts[i % pts.length];
      const x = s.x + -Math.sin(s.angle) * track.halfWidth * side;
      const y = s.y + Math.cos(s.angle) * track.halfWidth * side;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = PALETTE.trackLine;
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 30]);
  trace();
  ctx.stroke();
  ctx.setLineDash([]);

  // Start/finish line: a chequered band across the asphalt.
  const start = pts[track.startIndex];
  const nx = -Math.sin(start.angle);
  const ny = Math.cos(start.angle);
  const cell = 12;
  for (let row = -2; row < 2; row += 1) {
    for (let col = 0; col < Math.floor(track.width / cell); col += 1) {
      const across = -track.halfWidth + col * cell;
      const along = row * cell;
      ctx.fillStyle = (row + col) % 2 === 0 ? '#f2f2f2' : '#16181c';
      ctx.fillRect(
        start.x + nx * across + Math.cos(start.angle) * along - cell / 2,
        start.y + ny * across + Math.sin(start.angle) * along - cell / 2,
        cell + 1,
        cell + 1,
      );
    }
  }

  // Corner names are not baked into the world layer: the renderer draws them live
  // (see draw), skipping any that would fall half off the frame's edge.

  // Grandstand on the start straight: its name sits on the stand itself, where
  // no HUD panel can cover it.
  const g = track.landmarks.grandstand;
  ctx.fillStyle = PALETTE.grandstand;
  ctx.fillRect(g.x, g.y, g.w, g.h);
  ctx.fillStyle = '#a06a35';
  for (let i = 0; i < 8; i += 1) ctx.fillRect(g.x + 12 + i * 50, g.y + 8, 34, 12);
  ctx.fillStyle = '#f4f6f8';
  ctx.font = `bold 20px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('CINDERLOOP GRANDSTAND', g.x + g.w / 2, g.y + g.h - 10);

  // Tyre stacks guarding the hairpin and the Esses.
  for (const tyre of track.tyres) {
    ctx.fillStyle = PALETTE.tyre;
    ctx.beginPath();
    ctx.arc(tyre.x, tyre.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a3d44';
    ctx.beginPath();
    ctx.arc(tyre.x, tyre.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Trees: a dark canopy with a lighter crown.
  for (const tree of track.trees) {
    ctx.fillStyle = PALETTE.tree;
    ctx.beginPath();
    ctx.arc(tree.x, tree.y, tree.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tree.shade > 0.5 ? PALETTE.treeLight : PALETTE.tree;
    ctx.beginPath();
    ctx.arc(tree.x - tree.r * 0.25, tree.y - tree.r * 0.25, tree.r * 0.62, 0, Math.PI * 2);
    ctx.fill();
  }
  return { canvas, ox, oy };
}

/** Draw one car from above: nose, cockpit, rear wing, four wheels, number roundel. */
function drawCar(ctx, car) {
  const spec = car.spec;
  const len = spec.length;
  const wid = spec.width;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Wheels.
  ctx.fillStyle = '#14161a';
  const wheelW = 11;
  const wheelL = 9;
  for (const [wx, wy] of [[len * 0.28, -wid / 2 - 2], [len * 0.28, wid / 2 - 5], [-len * 0.3, -wid / 2 - 2], [-len * 0.3, wid / 2 - 5]]) {
    ctx.fillRect(wx - wheelL / 2, wy, wheelL, wheelW);
  }
  // Body: nose cone, main tub, rear wing — the silhouette differs per car.
  ctx.fillStyle = spec.dark;
  roundRect(ctx, -len / 2, -wid / 2, len, wid, 7);
  ctx.fill();
  ctx.fillStyle = spec.color;
  ctx.beginPath();
  ctx.moveTo(len / 2 + 6, 0);
  ctx.lineTo(len * 0.22, -wid * 0.34);
  ctx.lineTo(-len * 0.32, -wid * 0.42);
  ctx.lineTo(-len / 2, -wid * 0.3);
  ctx.lineTo(-len / 2, wid * 0.3);
  ctx.lineTo(-len * 0.32, wid * 0.42);
  ctx.lineTo(len * 0.22, wid * 0.34);
  ctx.closePath();
  ctx.fill();
  // Rear wing.
  ctx.fillStyle = spec.dark;
  ctx.fillRect(-len / 2 - 3, -wid / 2 - 3, 6, wid + 6);
  // Cockpit and helmet.
  ctx.fillStyle = '#20242c';
  ctx.beginPath();
  ctx.ellipse(-len * 0.05, 0, 9, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(len * 0.02, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  // Number roundel on the nose.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(len * 0.26, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let worldLayer = null;
  let worldTrack = null;

  function resize() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    canvas.width = Math.round(VIEW.width * scale);
    canvas.height = Math.round(VIEW.height * scale);
  }
  window.addEventListener('resize', resize);
  resize();

  return {
    /**
     * Paint one frame. `ui` carries the zoom and the car the camera follows; the HUD
     * module paints the panels and banners on top of this frame.
     */
    draw(state, screen, ui) {
      const track = state.track;
      if (worldTrack !== track) {
        worldLayer = paintWorld(track);
        worldTrack = track;
      }
      const scale = canvas.width / VIEW.width;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.fillStyle = PALETTE.grass;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);

      const focus = ui.focus || state.player;
      const zoom = ui.zoom || 1;
      const shake = state.shake || 0;
      const shX = (Math.random() - 0.5) * shake;
      const shY = (Math.random() - 0.5) * shake;
      const camX = clamp(focus.x + shX - VIEW.width / 2 / zoom, track.bounds.minX - 80, track.bounds.maxX + 80 - VIEW.width / zoom);
      const camY = clamp(focus.y + shY - VIEW.height / 2 / zoom, track.bounds.minY - 80, track.bounds.maxY + 80 - VIEW.height / zoom);
      ctx.save();
      ctx.scale(zoom, zoom);
      ctx.translate(-camX, -camY);
      ctx.drawImage(worldLayer.canvas, -worldLayer.ox, -worldLayer.oy);
      // Skid marks, then dust, then the cars (player last, on top). The marks are
      // wide and dark enough to read as a drift at a glance, not a faint scratch.
      ctx.strokeStyle = 'rgba(20, 20, 24, 0.62)';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      for (const skid of state.effects.skids) {
        ctx.globalAlpha = skid.life * 0.9;
        ctx.beginPath();
        ctx.moveTo(skid.x1, skid.y1);
        ctx.lineTo(skid.x2, skid.y2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      for (const puff of state.effects.puffs) {
        ctx.globalAlpha = puff.life * 0.4;
        ctx.fillStyle = '#cbb98a';
        ctx.beginPath();
        ctx.arc(puff.x, puff.y, puff.r * (1.6 - puff.life * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      const order = [...state.cars].sort((a, b) => (a === state.player ? 1 : b === state.player ? -1 : 0));
      for (const car of order) drawCar(ctx, car);
      ctx.restore();

      // Corner names, on the infield side of the asphalt (toward the circuit's
      // centre, clear of the tyre stacks), drawn only when the whole name fits
      // inside the frame — a name half off the edge reads as a mistake.
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = `bold 22px ${FONT}`;
      ctx.textAlign = 'center';
      const centreX = (track.bounds.minX + track.bounds.maxX) / 2;
      const centreY = (track.bounds.minY + track.bounds.maxY) / 2;
      for (const corner of track.corners) {
        const s = track.samples[Math.floor(corner.at * track.samples.length)];
        const dx = centreX - s.x;
        const dy = centreY - s.y;
        const d = Math.hypot(dx, dy) || 1;
        const wx = s.x + (dx / d) * (track.halfWidth + 78);
        const wy = s.y + (dy / d) * (track.halfWidth + 78);
        const sx = (wx - camX) * zoom;
        const sy = (wy - camY) * zoom;
        const w = ctx.measureText(corner.name).width;
        if (sx - w / 2 < 10 || sx + w / 2 > VIEW.width - 10 || sy < 32 || sy > VIEW.height - 12) continue;
        ctx.fillText(corner.name, sx, sy);
      }

      // Speed lines at the frame edges when the player is flat out: short, faint
      // ticks, so they read as speed rather than scratches across the grass.
      const kmh = speedKmh(state.player);
      if (kmh > 150 && (screen === SCREEN_PLAY || screen === SCREEN_COUNTDOWN)) {
        const strength = Math.min(1, (kmh - 150) / 90);
        ctx.strokeStyle = `rgba(255,255,255,${0.2 * strength})`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 8; i += 1) {
          const y = ((i * 137 + Math.floor(performance.now() / 16) * 53) % 900) - 50;
          const len = 18 + strength * 40;
          ctx.beginPath();
          ctx.moveTo(18, y);
          ctx.lineTo(18 + len, y);
          ctx.moveTo(VIEW.width - 18, y + 40);
          ctx.lineTo(VIEW.width - 18 - len, y + 40);
          ctx.stroke();
        }
      }
    },
  };
}
