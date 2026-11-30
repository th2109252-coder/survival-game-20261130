// Emberfall — everything drawn, and nothing else: the wilds, the day/night sky,
// the survivor, the wolves, the campfire light, and the HUD. All animation is
// driven by state.elapsed, never the wall clock, so a staged screenshot is
// reproducible frame for frame.
import { BUILD, FIELD, PALETTE, PLAYER, VIEW, WIN_DAY } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_WIN = 2;
export const SCREEN_OVER = 3;

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Deterministic speckles: a hash of the grid cell, so the grass never flickers. */
function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

const lightCanvas = document.createElement('canvas');
lightCanvas.width = FIELD.width;
lightCanvas.height = FIELD.height;
const lightCtx = lightCanvas.getContext('2d');

function clockText(state) {
  const totalMinutes = 6 * 60 + (state.elapsed % 90) * 16;
  const hh = Math.floor(totalMinutes / 60) % 24;
  const mm = Math.floor(totalMinutes % 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = '#20262e';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, w * Math.min(1, Math.max(0, frac))), h);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h / 2 + 0.5);
  ctx.textAlign = 'left';
}

function drawTree(ctx, x, y, hits, t) {
  const sway = Math.sin(t * 1.3 + x * 0.05) * 2;
  ctx.fillStyle = PALETTE.treeTrunk;
  ctx.fillRect(x - 4, y - 6, 8, 22);
  ctx.fillStyle = hits === 1 ? '#7a8a4a' : PALETTE.tree;
  ctx.beginPath();
  ctx.moveTo(x + sway, y - 52);
  ctx.lineTo(x - 24, y - 4);
  ctx.lineTo(x + 24, y - 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = hits === 1 ? '#8a9a55' : '#357a3d';
  ctx.beginPath();
  ctx.moveTo(x + sway, y - 66);
  ctx.lineTo(x - 16, y - 26);
  ctx.lineTo(x + 16, y - 26);
  ctx.closePath();
  ctx.fill();
  if (hits < 3) {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${hits}`, x, y - 74);
  }
}

function drawRock(ctx, x, y, hits) {
  ctx.fillStyle = PALETTE.rockDark;
  ctx.beginPath();
  ctx.ellipse(x, y + 8, 24, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hits === 1 ? '#a8adb5' : PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(x - 20, y + 8);
  ctx.lineTo(x - 12, y - 14);
  ctx.lineTo(x + 8, y - 18);
  ctx.lineTo(x + 20, y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 14);
  ctx.lineTo(x + 8, y - 18);
  ctx.lineTo(x + 2, y - 2);
  ctx.closePath();
  ctx.fill();
  if (hits < 3) {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${hits}`, x, y - 26);
  }
}

function drawBush(ctx, x, y, hits, t) {
  ctx.fillStyle = PALETTE.bush;
  ctx.beginPath();
  ctx.arc(x - 10, y + 2, 13, 0, Math.PI * 2);
  ctx.arc(x + 10, y + 2, 13, 0, Math.PI * 2);
  ctx.arc(x, y - 8, 15, 0, Math.PI * 2);
  ctx.fill();
  if (hits > 0) {
    const bob = Math.sin(t * 2 + x) * 1.5;
    ctx.fillStyle = PALETTE.berry;
    ctx.beginPath();
    ctx.arc(x - 8, y - 4 + bob, 4, 0, Math.PI * 2);
    ctx.arc(x + 9, y - 8 - bob, 4, 0, Math.PI * 2);
    ctx.arc(x + 1, y + 4 + bob, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  if (hits < 2) {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${hits}`, x, y - 26);
  }
}

function drawCampfire(ctx, x, y, t) {
  ctx.fillStyle = '#5d6167';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 26, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 16, y + 4);
  ctx.lineTo(x + 16, y + 12);
  ctx.moveTo(x + 16, y + 4);
  ctx.lineTo(x - 16, y + 12);
  ctx.stroke();
  const flick = 1 + Math.sin(t * 9 + x) * 0.12 + Math.sin(t * 23) * 0.08;
  ctx.fillStyle = PALETTE.fire;
  ctx.beginPath();
  ctx.moveTo(x, y - 34 * flick);
  ctx.quadraticCurveTo(x + 14, y - 8, x + 8, y + 8);
  ctx.quadraticCurveTo(x - 8, y + 8, x - 14, y - 8);
  ctx.quadraticCurveTo(x - 6, y - 18, x, y - 34 * flick);
  ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath();
  ctx.moveTo(x, y - 20 * flick);
  ctx.quadraticCurveTo(x + 8, y - 4, x + 4, y + 8);
  ctx.quadraticCurveTo(x - 4, y + 8, x - 8, y - 4);
  ctx.quadraticCurveTo(x - 3, y - 12, x, y - 20 * flick);
  ctx.fill();
}

function drawShelter(ctx, x, y) {
  ctx.fillStyle = PALETTE.shelterWood;
  ctx.fillRect(x - 34, y - 26, 68, 34);
  ctx.fillStyle = PALETTE.shelterRoof;
  ctx.beginPath();
  ctx.moveTo(x - 42, y - 24);
  ctx.lineTo(x, y - 58);
  ctx.lineTo(x + 42, y - 24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1a1210';
  ctx.fillRect(x - 12, y - 12, 24, 20);
  ctx.fillStyle = 'rgba(255, 214, 90, 0.85)';
  ctx.fillRect(x - 9, y - 9, 18, 14);
}

function drawWolf(ctx, w, t) {
  const bob = Math.sin(t * 6 + w.phase) * 2;
  ctx.fillStyle = PALETTE.wolf;
  ctx.beginPath();
  ctx.ellipse(w.x, w.y + bob, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  const dir = w.x < 640 ? 1 : -1;
  ctx.beginPath();
  ctx.arc(w.x + dir * 18, w.y - 6 + bob, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w.x + dir * 12, w.y - 13 + bob);
  ctx.lineTo(w.x + dir * 16, y2(w.y, bob));
  ctx.lineTo(w.x + dir * 20, w.y - 12 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.wolfEye;
  ctx.beginPath();
  ctx.arc(w.x + dir * 21, w.y - 7 + bob, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.wolf;
  ctx.beginPath();
  ctx.moveTo(w.x - dir * 18, w.y + bob);
  ctx.lineTo(w.x - dir * 30, w.y - 6 + bob);
  ctx.lineTo(w.x - dir * 28, w.y + 4 + bob);
  ctx.closePath();
  ctx.fill();
  if (w.hp === 1) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('!', w.x, w.y - 24 + bob);
  }
  function y2(y, b) { return y - 20 + b; }
}

function drawPlayer(ctx, p, t) {
  const walk = Math.sin(t * 10) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 13, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // axe, swung out while swinging
  const swing = p.swing > 0 ? Math.sin((0.22 - p.swing) / 0.22 * Math.PI) : 0;
  const axeAngle = p.facing + swing * 1.6;
  const ax = p.x + Math.cos(axeAngle) * 22;
  const ay = p.y + Math.sin(axeAngle) * 22 - 4;
  ctx.strokeStyle = '#8a6b46';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 2);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  ctx.fillStyle = '#c8ccd2';
  ctx.beginPath();
  ctx.arc(ax, ay, 7, 0, Math.PI * 2);
  ctx.fill();
  if (swing > 0.15) {
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.7 * swing})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 2, 44, p.facing - 1.1, p.facing + 1.1);
    ctx.stroke();
  }
  // body
  ctx.fillStyle = PALETTE.playerShirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c98a';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 2, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 6, 8, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#2c2c2c';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.facing) * 3, p.y - 2 + Math.sin(p.facing) * 3, 1.8, 0, Math.PI * 2);
  ctx.fill();
  if (p.invulnerable > 0 && Math.floor(t * 12) % 2 === 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (p.gatherTarget) {
    const frac = p.gatherProgress / 0.55;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x - 18, p.y - 34, 36, 6);
    ctx.fillStyle = PALETTE.good;
    ctx.fillRect(p.x - 17, p.y - 33, 34 * Math.min(1, frac), 4);
  }
}

function drawHUD(ctx, state) {
  const s = state;
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(12, 12, 300, 118, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 16px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`Day ${s.day}  ·  ${clockText(s)}${s.night ? '  ·  NIGHT' : ''}`, 24, 36);
  bar(ctx, 24, 46, 276, 16, s.health / 100, s.health < 30 ? PALETTE.bad : PALETTE.heart, 'HP', `${Math.ceil(s.health)}`);
  bar(ctx, 24, 68, 276, 16, s.hunger / 100, s.hunger < 30 ? PALETTE.bad : PALETTE.hunger, 'FOOD', `${Math.ceil(s.hunger)}`);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`Score ${s.score}   Best ${s.best}`, 24, 104);
  if (s.night) {
    ctx.fillStyle = PALETTE.warn;
    ctx.fillText('Wolves hunt at night — stay near the fire!', 24, 122);
  }

  // inventory
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(12, 140, 300, 92, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText('INVENTORY', 24, 162);
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = '#d8a35d';
  ctx.fillText(`Wood ${s.wood}`, 24, 186);
  ctx.fillStyle = '#b9bec6';
  ctx.fillText(`Stone ${s.stone}`, 130, 186);
  ctx.fillStyle = '#ff8fa3';
  ctx.fillText(`Food ${s.food}`, 226, 186);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12px ${FONT}`;
  ctx.fillText('[1] Campfire 5 wood + 3 stone   [2] Shelter 8 wood + 4 stone', 24, 210);
  ctx.fillText('[E] Gather   [Space] Swing axe   [Q] Eat', 24, 226);

  // goal line
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.roundRect(FIELD.width - 312, 12, 300, 46, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = s.day >= WIN_DAY || stateHasShelter(s) ? PALETTE.good : PALETTE.text;
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(sheltersText(s), FIELD.width - 24, 30);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `12px ${FONT}`;
  ctx.fillText(campfireText(s), FIELD.width - 24, 48);
  ctx.textAlign = 'left';

  if (s.messageTimer > 0 && s.message) {
    ctx.fillStyle = 'rgba(12,18,26,0.85)';
    const w = ctx.measureText(s.message).width + 28;
    ctx.beginPath();
    ctx.roundRect(FIELD.width / 2 - w / 2, FIELD.height - 64, w, 34, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(s.message, FIELD.width / 2, FIELD.height - 41);
    ctx.textAlign = 'left';
  }
}

function stateHasShelter(s) { return s.shelters.length >= 1; }
function sheltersText(s) {
  if (s.shelters.length >= 1) return '✓ Shelter built';
  return 'Goal: build a shelter, survive 3 nights';
}
function campfireText(s) {
  if (s.campfires.length >= 1) return '✓ Campfire lit — wolves keep their distance';
  return 'Build a campfire before dark (5 wood + 3 stone)';
}

function drawNight(ctx, state, t) {
  const darkness = 1 - state.light;
  if (darkness <= 0.02) return;
  const lc = lightCtx;
  lc.clearRect(0, 0, FIELD.width, FIELD.height);
  lc.globalCompositeOperation = 'source-over';
  lc.fillStyle = `rgba(6, 10, 24, ${0.82 * darkness})`;
  lc.fillRect(0, 0, FIELD.width, FIELD.height);
  lc.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r) => {
    const g = lc.createRadialGradient(x, y, 10, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lc.fillStyle = g;
    lc.beginPath();
    lc.arc(x, y, r, 0, Math.PI * 2);
    lc.fill();
  };
  const p = state.player;
  hole(p.x, p.y, 150);
  for (const f of state.campfires) {
    const flick = BUILD.campfireLight * (1 + Math.sin(t * 7 + f.x) * 0.06);
    hole(f.x, f.y, flick);
  }
  ctx.drawImage(lightCanvas, 0, 0);
  // moon, once it is properly night (not while the sun is still up at dusk)
  if (!state.night) return;
  ctx.fillStyle = 'rgba(240, 240, 220, 0.9)';
  ctx.beginPath();
  ctx.arc(1140, 84, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(6, 10, 24, ${0.25 * darkness})`;
  ctx.beginPath();
  ctx.arc(1132, 78, 22, 0, Math.PI * 2);
  ctx.fill();
}

function drawWorld(ctx, state, t) {
  const light = state.light;
  const sky = state.night ? PALETTE.nightSky : (light > 0.85 ? PALETTE.daySky : PALETTE.duskSky);
  const grass = state.night ? PALETTE.grassNight : (light > 0.85 ? PALETTE.grassDay : PALETTE.grassDusk);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, 120);
  ctx.fillStyle = grass;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // speckles
  for (let gy = 0; gy < FIELD.height; gy += 46) {
    for (let gx = 0; gx < FIELD.width; gx += 46) {
      const h = hash(gx, gy);
      if (h < 0.28) {
        ctx.fillStyle = state.night ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.07)';
        ctx.beginPath();
        ctx.arc(gx + h * 40, gy + (h * 91 % 40), 3 + h * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // dirt clearing at spawn
  ctx.fillStyle = state.night ? PALETTE.dirtNight : PALETTE.dirt;
  ctx.beginPath();
  ctx.ellipse(FIELD.width / 2, FIELD.height / 2, 90, 60, 0, 0, Math.PI * 2);
  ctx.fill();
  // sun / moon in the sky strip
  if (!state.night) {
    const dayFrac = (state.elapsed % 90) / (90 * (13 / 24));
    const sx = 120 + dayFrac * 1040;
    const sy = 96 - Math.sin(dayFrac * Math.PI) * 52;
    ctx.fillStyle = '#ffd94a';
    ctx.beginPath();
    ctx.arc(sx, sy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 74, 0.25)';
    ctx.beginPath();
    ctx.arc(sx, sy, 38, 0, Math.PI * 2);
    ctx.fill();
  }
  // resources and buildings, sorted by y so nearer things draw over farther ones
  const drawables = [];
  for (const r of state.trees) if (r.active) drawables.push({ y: r.y, f: () => drawTree(ctx, r.x, r.y, r.hits, t) });
  for (const r of state.rocks) if (r.active) drawables.push({ y: r.y, f: () => drawRock(ctx, r.x, r.y, r.hits) });
  for (const r of state.bushes) if (r.active) drawables.push({ y: r.y, f: () => drawBush(ctx, r.x, r.y, r.hits, t) });
  for (const f of state.campfires) drawables.push({ y: f.y, f: () => drawCampfire(ctx, f.x, f.y, t) });
  for (const s of state.shelters) drawables.push({ y: s.y, f: () => drawShelter(ctx, s.x, s.y) });
  for (const w of state.wolves) if (w.active) drawables.push({ y: w.y, f: () => drawWolf(ctx, w, t) });
  drawables.push({ y: state.player.y, f: () => drawPlayer(ctx, state.player, t) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.f();
  drawNight(ctx, state, t);
}

function overlay(ctx, title, lines, accent, hint) {
  ctx.fillStyle = 'rgba(6, 10, 18, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = accent;
  ctx.font = `bold 54px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(title, FIELD.width / 2, 250);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `21px ${FONT}`;
  let y = 310;
  for (const line of lines) {
    ctx.fillText(line, FIELD.width / 2, y);
    y += 34;
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `16px ${FONT}`;
  ctx.fillText(hint, FIELD.width / 2, y + 30);
  ctx.textAlign = 'left';
}

export function draw(ctx, state, screen, t) {
  ctx.clearRect(0, 0, FIELD.width, FIELD.height);
  if (screen === SCREEN_TITLE) {
    drawWorld(ctx, state, t);
    overlay(ctx, 'EMBERFALL', [
      'Survive the wilds. Gather by day, fear the dark.',
      'Chop wood, crack stone, pick berries — build a campfire',
      'and a shelter, and live to see the dawn of Day 4.',
    ], '#ffb347', 'Press Enter or click to begin  ·  WASD move  ·  E gather  ·  Space swing  ·  1 campfire  ·  2 shelter  ·  Q eat');
    return;
  }
  drawWorld(ctx, state, t);
  drawHUD(ctx, state);
  if (screen === SCREEN_WIN) {
    overlay(ctx, 'YOU SURVIVED', [
      `Dawn of Day ${state.day} — the shelter held, the fire never died.`,
      `Score ${state.score}  ·  gathered ${state.gathered}  ·  wolves driven off ${state.wolvesDriven}`,
      `Best ${state.best}`,
    ], PALETTE.good, 'Press R to try again.');
  } else if (screen === SCREEN_OVER) {
    const cause = state.hunger <= 0 ? 'Hunger took you in the dark.' : 'The wilds claimed another survivor.';
    overlay(ctx, 'THE WILDS WIN', [
      cause,
      `You lasted ${state.day - 1} night${state.day - 1 === 1 ? '' : 's'}  ·  Score ${state.score}  ·  Best ${state.best}`,
    ], PALETTE.bad, 'Press R to try again.');
  }
}

// Re-exported for tests: clock text and light level helpers.
export function clockTextFor(state) { return clockText(state); }
export { VIEW };
