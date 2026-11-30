// The screenshot scenes behind ?shot=start|play|night|end. Each one plays the
// real rules forward from a fresh world for a fixed stretch, steered by a
// simple autopilot (gather what is needed, build before dark, stay by the fire
// at night and swing the axe when a wolf closes in), so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { BUILD, FIELD, PLAYER, STEP, WOLF } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { angleTo, dist2 } from './random.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 36;
const NIGHT_CAP_SECONDS = 150;
const END_LIMIT_SECONDS = 340;

function emptyInput() {
  return { mx: 0, my: 0, interact: false, attack: false, attackAngle: null, eat: false, buildFire: false, buildShelter: false };
}

/** The autopilot's one-step decision, given the live state. */
function autopilot(state) {
  const input = emptyInput();
  const p = state.player;

  // A wolf in axe range: swing at it.
  let threat = null;
  let threatD = Infinity;
  for (const w of state.wolves) {
    if (!w.active) continue;
    const d = dist2(p.x, p.y, w.x, w.y);
    if (d < threatD) { threatD = d; threat = w; }
  }
  if (threat && threatD < (PLAYER.axeRange + WOLF.radius + 26) ** 2) {
    const a = angleTo(p.x, p.y, threat.x, threat.y);
    input.attackAngle = a;
    input.attack = true;
    const d = Math.sqrt(threatD);
    if (d > PLAYER.axeRange) {
      input.mx = (threat.x - p.x) / d;
      input.my = (threat.y - p.y) / d;
    }
    return input;
  }

  // Hungry and holding food: eat.
  if (state.hunger < 45 && state.food > 0) {
    input.eat = true;
    return input;
  }

  // Night: stay by the fire if there is one.
  if (state.night && state.campfires.length > 0) {
    const f = state.campfires[0];
    const d = Math.sqrt(dist2(p.x, p.y, f.x, f.y));
    if (d > 95) {
      input.mx = (f.x - p.x) / d;
      input.my = (f.y - p.y) / d;
    }
    return input;
  }

  // Build a campfire as soon as it can be afforded.
  if (state.campfires.length === 0 && state.wood >= BUILD.campfireWood && state.stone >= BUILD.campfireStone) {
    input.buildFire = true;
    return input;
  }
  // Build the shelter from day 2 once it can be afforded.
  if (state.shelters.length === 0 && state.day >= 2 && state.wood >= BUILD.shelterWood && state.stone >= BUILD.shelterStone) {
    input.buildShelter = true;
    return input;
  }

  // Gather what is needed most: whatever the next build is short of, then food.
  let kind = 'tree';
  if (state.campfires.length === 0) {
    kind = state.wood < BUILD.campfireWood ? 'tree' : (state.stone < BUILD.campfireStone ? 'rock' : 'tree');
  } else if (state.shelters.length === 0) {
    if (state.wood < BUILD.shelterWood) kind = 'tree';
    else if (state.stone < BUILD.shelterStone) kind = 'rock';
    else kind = state.food < 4 ? 'bush' : 'tree';
  } else {
    kind = state.food < 5 ? 'bush' : 'tree';
  }
  const pool = kind === 'tree' ? state.trees : kind === 'rock' ? state.rocks : state.bushes;
  let target = null;
  let targetD = Infinity;
  for (const r of pool) {
    if (!r.active || r.hits <= 0) continue;
    const d = dist2(p.x, p.y, r.x, r.y);
    if (d < targetD) { targetD = d; target = r; }
  }
  if (target) {
    const d = Math.sqrt(targetD);
    if (d <= PLAYER.gatherRange - 6) {
      input.interact = true;
    } else {
      input.mx = (target.x - p.x) / d;
      input.my = (target.y - p.y) / d;
    }
  }
  return input;
}

function stepWorld(world, seconds, until) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, autopilot(world.state));
    if (until && until(world.state, events)) break;
    if (world.state.status !== 'play') break;
  }
}

/**
 * Set `world` to the named scene (start, play, night or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'night' && name !== 'end') {
    state.status = 'play';
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, emptyInput());
    state.status = 'title';
    return { screen: SCREEN_TITLE };
  }
  state.status = 'play';
  if (name === 'play') {
    stepWorld(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'night') {
    stepWorld(world, NIGHT_CAP_SECONDS, (s) => {
      if (!s.night) return false;
      for (const w of s.wolves) {
        if (w.active && dist2(s.player.x, s.player.y, w.x, w.y) < 300 * 300) return true;
      }
      return false;
    });
    return { screen: SCREEN_PLAY };
  }
  // end: play for up to three days; stop at a win or a loss.
  stepWorld(world, END_LIMIT_SECONDS, (s, events) => (events & (EVENT_WIN | EVENT_OVER)) !== 0);
  if (state.status === 'win') return { screen: SCREEN_WIN };
  if (state.status === 'over') return { screen: SCREEN_OVER };
  return { screen: SCREEN_PLAY };
}
