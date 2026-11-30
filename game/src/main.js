// Emberfall — Survive the Wilds. Boot, fixed-step loop, screens and sounds.
// ?seed=N replays a world; ?shot=start|play|night|end stages one deterministic
// screenshot scene, renders it once and stops, so the frame is reproducible.
import { BEST_KEY, STEP } from './config.js';
import { mulberry32 } from './random.js';
import {
  createWorld, EVENT_BUILD, EVENT_DAWN, EVENT_EAT, EVENT_GATHER, EVENT_HIT,
  EVENT_NIGHT, EVENT_OVER, EVENT_WIN, EVENT_WOLF_DOWN,
} from './world.js';
import { draw, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '7') || 7;
const shot = params.get('shot');
const random = mulberry32(seed);
const world = createWorld(random);
const state = world.state;
window.__emberfall = { state, world };
const input = createInput(canvas);
const audio = createAudio();

try {
  state.best = Number(localStorage.getItem(BEST_KEY) || '0') || 0;
} catch {
  state.best = 0;
}

let screen = SCREEN_TITLE;
let paused = false;
let statusTimer = 0;

function announce(text) {
  statusEl.textContent = text;
  statusTimer = 3;
}

function react(events) {
  if (events & EVENT_GATHER) audio.gather();
  if (events & EVENT_BUILD) audio.build();
  if (events & EVENT_EAT) audio.eat();
  if (events & EVENT_HIT) audio.hit();
  if (events & EVENT_WOLF_DOWN) audio.wolfDown();
  if (events & EVENT_NIGHT) { audio.night(); announce('Night falls — wolves are out. Stay near the fire!'); }
  if (events & EVENT_DAWN) { audio.dawn(); announce(`Day ${state.day} — the sun is up.`); }
  if (events & EVENT_WIN) {
    audio.win();
    if (state.score > state.best) {
      state.best = state.score;
      try { localStorage.setItem(BEST_KEY, String(state.best)); } catch { /* private mode */ }
    }
    announce(`You survived! Score ${state.score}.`);
  }
  if (events & EVENT_OVER) {
    if (state.score > state.best) {
      state.best = state.score;
      try { localStorage.setItem(BEST_KEY, String(state.best)); } catch { /* private mode */ }
    }
    announce(state.hunger <= 0 ? 'Starved in the wilds.' : 'The wilds claimed another survivor.');
  }
}

function stepInput() {
  const actions = input.consumeActions();
  const pressed = input.consume();
  if (pressed.mute) {
    const muted = audio.toggleMute();
    announce(muted ? 'Sound muted.' : 'Sound on.');
  }
  if (pressed.pause && state.status === 'play') {
    paused = !paused;
    announce(paused ? 'Paused.' : 'Back to the wilds.');
  }
  if (pressed.start) audio.unlock();
  if (screen === SCREEN_TITLE && pressed.start && state.status === 'title') {
    state.status = 'play';
    screen = SCREEN_PLAY;
    announce('Survive! Gather by day, build before dark, live to Day 4.');
  }
  if ((screen === SCREEN_OVER || screen === SCREEN_WIN) && pressed.restart) {
    world.reset();
    state.status = 'play';
    screen = SCREEN_PLAY;
    paused = false;
    announce('A fresh start in the wilds.');
  }
  if (input.mouseAttack) {
    input.attack = true;
    input.attackAngle = Math.atan2(input.mouseAttackY - state.player.y, input.mouseAttackX - state.player.x);
  }
  return { ...input, ...actions };
}

let last = performance.now();
let acc = 0;
let shotDone = false;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (shot) {
    if (!shotDone) {
      const staged = stageShot(shot, world);
      screen = staged.screen;
      draw(ctx, state, screen, state.elapsed);
      shotDone = true;
      document.title = `Emberfall shot:${shot} seed:${seed}`;
    }
    return;
  }
  const live = stepInput();
  if (!paused && state.status === 'play') {
    acc += dt;
    while (acc >= STEP) {
      const events = world.step(STEP, live);
      react(events);
      acc -= STEP;
      if (state.status === 'win') { screen = SCREEN_WIN; break; }
      if (state.status === 'over') { screen = SCREEN_OVER; break; }
    }
  }
  if (statusTimer > 0) {
    statusTimer -= dt;
    if (statusTimer <= 0) statusEl.textContent = '';
  }
  draw(ctx, state, screen, state.elapsed);
  requestAnimationFrame(frame);
}

if (shot) {
  requestAnimationFrame(frame);
} else {
  requestAnimationFrame(frame);
}
