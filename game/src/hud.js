// The HUD and the screens: lap counter, speed readout, position, race clock, the
// track minimap, the start lights, and the title, pause and results screens. Every
// panel sits at the frame's edges, so the road itself is never covered.

import { VIEW, PALETTE, FONT, RACE } from './config.js';
import { playerSpeedKmh, formatTime, currentCorner } from './race.js';
import { SCREEN_TITLE, SCREEN_COUNTDOWN, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER } from './render.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

function label(ctx, text, x, y, size, color, align) {
  ctx.fillStyle = color || PALETTE.hudMuted;
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

/** The minimap: the whole circuit, shrunk, with a dot per car (the player ringed). */
function drawMinimap(ctx, state, x, y, w, h) {
  const track = state.track;
  const sx = w / (track.bounds.maxX - track.bounds.minX);
  const sy = h / (track.bounds.maxY - track.bounds.minY);
  const scale = Math.min(sx, sy);
  const ox = x + (w - (track.bounds.maxX - track.bounds.minX) * scale) / 2;
  const oy = y + (h - (track.bounds.maxY - track.bounds.minY) * scale) / 2;
  const px = (wx) => ox + (wx - track.bounds.minX) * scale;
  const py = (wy) => oy + (wy - track.bounds.minY) * scale;
  panel(ctx, x - 8, y - 8, w + 16, h + 16);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= track.samples.length; i += 4) {
    const s = track.samples[i % track.samples.length];
    if (i === 0) ctx.moveTo(px(s.x), py(s.y));
    else ctx.lineTo(px(s.x), py(s.y));
  }
  ctx.closePath();
  ctx.stroke();
  for (const car of state.cars) {
    ctx.fillStyle = car.spec.color;
    ctx.beginPath();
    ctx.arc(px(car.x), py(car.y), car === state.player ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    if (car === state.player) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px(car.x), py(car.y), 10, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

/** The start lights: three red lamps, then all green. */
function drawLights(ctx, state, cx, y) {
  const lit = state.lightsLit;
  const green = state.phase === 'racing';
  for (let i = 0; i < RACE.lights; i += 1) {
    const x = cx + (i - 1) * 64;
    ctx.fillStyle = '#101318';
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = green ? PALETTE.lightGreen : i < lit ? PALETTE.lightRed : PALETTE.lightOff;
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A big centre banner, used for the countdown, lap changes and the finish. */
function banner(ctx, text, sub, y) {
  ctx.fillStyle = 'rgba(12, 16, 24, 0.72)';
  const w = ctx.measureText(text).width + 90;
  ctx.beginPath();
  ctx.roundRect(VIEW.width / 2 - w / 2, y - 52, w, 84, 12);
  ctx.fill();
  ctx.fillStyle = PALETTE.banner;
  ctx.font = `bold 44px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW.width / 2, y);
  if (sub) {
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(sub, VIEW.width / 2, y + 30);
  }
}

export function drawHud(ctx, canvas, state, screen, ui) {
  const scale = canvas.width / VIEW.width;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const kmh = playerSpeedKmh(state);

  if (screen === SCREEN_TITLE) {
    ctx.fillStyle = 'rgba(10, 14, 20, 0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.banner;
    ctx.font = `bold 72px ${FONT}`;
    ctx.fillText('CINDERLOOP', VIEW.width / 2, 250);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 40px ${FONT}`;
    ctx.fillText('GRAND PRIX', VIEW.width / 2, 305);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = `26px ${FONT}`;
    ctx.fillText('Three laps around Heron Lake. Brake early for the hairpin.', VIEW.width / 2, 360);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText('Press SPACE or click to race', VIEW.width / 2, 470);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = `22px ${FONT}`;
    ctx.fillText('Steer  ← →  or  A / D      Accelerate  ↑  or hold mouse      Brake  ↓  or  S      Pause  P      Mute  M', VIEW.width / 2, 530);
    if (ui.best) {
      ctx.fillStyle = PALETTE.hudAccent;
      ctx.font = `bold 24px ${FONT}`;
      ctx.fillText(`Best finish: ${formatTime(ui.best)}`, VIEW.width / 2, 590);
    }
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = `20px ${FONT}`;
    ctx.fillText('MIRA  •  BRAM  •  SABLE  —  three rivals, one red car: yours.', VIEW.width / 2, 650);
    return;
  }

  // Race HUD: lap + position top-left, speed top-right, minimap bottom-right.
  // The lap panel is tall enough that the race clock sits inside it, not on its edge.
  panel(ctx, 20, 20, 250, 106);
  label(ctx, 'LAP', 40, 48, 18);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 40px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.min(state.lap, RACE.laps)} / ${RACE.laps}`, 40, 90);
  ctx.fillStyle = state.position === 1 ? PALETTE.hudAccent : PALETTE.hudText;
  ctx.font = `bold 40px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(`P${state.position}`, 250, 90);
  ctx.textAlign = 'left';
  label(ctx, formatTime(state.raceTime), 40, 116, 18, PALETTE.hudMuted);

  // The speed number ends well inside the panel so the "km/h" unit never spills
  // past the panel's edge onto the grass, where it was unreadable.
  panel(ctx, VIEW.width - 270, 20, 250, 106);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 56px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh), VIEW.width - 96, 84);
  label(ctx, 'km/h', VIEW.width - 86, 84, 20, PALETTE.hudMuted);
  label(ctx, state.player.offTrack ? 'OFF TRACK — SLOW' : state.player.drifting ? 'DRIFT!' : 'CINDERLOOP CIRCUIT', VIEW.width - 250, 116, 15, state.player.drifting ? PALETTE.hudAccent : PALETTE.hudMuted);

  const corner = currentCorner(state);
  if (corner && screen === SCREEN_PLAY) {
    label(ctx, corner, VIEW.width / 2, 52, 22, 'rgba(255,255,255,0.85)', 'center');
  }

  drawMinimap(ctx, state, VIEW.width - 240, VIEW.height - 170, 200, 130);

  if (state.bestLap > 0) {
    label(ctx, `BEST LAP ${formatTime(state.bestLap)}`, 24, VIEW.height - 24, 18, PALETTE.hudMuted);
  }

  if (screen === SCREEN_COUNTDOWN) {
    drawLights(ctx, state, VIEW.width / 2, 190);
    label(ctx, 'LIGHTS OUT IN…', VIEW.width / 2, 140, 24, PALETTE.hudText, 'center');
  }

  if (ui.flash && ui.flash.until > performance.now()) {
    banner(ctx, ui.flash.text, ui.flash.sub || '', 300);
  }

  if (screen === SCREEN_OVER && state.results) {
    ctx.fillStyle = 'rgba(10, 14, 20, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.banner;
    ctx.font = `bold 54px ${FONT}`;
    ctx.fillText(state.position === 1 ? 'YOU WIN THE CINDERLOOP!' : `P${state.position} — RACE OVER`, VIEW.width / 2, 180);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText(`Your time: ${formatTime(state.finishTime)}    Best lap: ${formatTime(state.bestLap)}`, VIEW.width / 2, 228);
    const rows = state.results;
    const tableW = 560;
    const tableX = VIEW.width / 2 - tableW / 2;
    const tableY = 270;
    panel(ctx, tableX, tableY, tableW, 60 + rows.length * 46);
    rows.forEach((row, i) => {
      const y = tableY + 52 + i * 46;
      ctx.fillStyle = row.name === 'YOU' ? PALETTE.hudAccent : PALETTE.hudText;
      ctx.font = `bold 26px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(`${row.place}.  ${row.name}`, tableX + 24, y);
      ctx.textAlign = 'right';
      ctx.fillText(row.time ? formatTime(row.time) : row.gap < 0 ? `${row.gap.toFixed(1)}s` : `+${row.gap.toFixed(1)}s`, tableX + tableW - 24, y);
      ctx.fillStyle = row.color;
      ctx.beginPath();
      ctx.arc(tableX + tableW - 150, y - 8, 8, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Press R or SPACE to race again', VIEW.width / 2, tableY + 60 + rows.length * 46 + 56);
  }

  if (screen === SCREEN_PAUSED) {
    ctx.fillStyle = 'rgba(10, 14, 20, 0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 56px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2);
    ctx.font = `26px ${FONT}`;
    ctx.fillText('Press P or SPACE to keep racing', VIEW.width / 2, VIEW.height / 2 + 48);
  }
}
