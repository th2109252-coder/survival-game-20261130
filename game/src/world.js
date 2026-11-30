// Emberfall — the game's rules and state, with no drawing and no browser in it:
// the survivor, the day/night clock, hunger and health, trees, rocks and berry
// bushes to gather, campfires and a shelter to build, and the wolves that hunt
// at night. step() advances one fixed step and returns what happened as bit
// flags, so the caller can react without the world knowing about screens or
// sound. Nothing here allocates after createWorld returns.
import {
  BUILD, DAY_LENGTH, FIELD, PLAYER, RESOURCE, VITALS, WIN_DAY, WOLF,
} from './config.js';
import { angleTo, clamp, dist2, mulberry32 } from './random.js';

export const EVENT_GATHER = 1;
export const EVENT_BUILD = 2;
export const EVENT_HIT = 4;
export const EVENT_WOLF_DOWN = 8;
export const EVENT_EAT = 16;
export const EVENT_WIN = 32;
export const EVENT_OVER = 64;
export const EVENT_NIGHT = 128;
export const EVENT_DAWN = 256;

const TAU = Math.PI * 2;

function overlapsCircle(ax, ay, ar, bx, by, br) {
  const dx = ax - bx;
  const dy = ay - by;
  const r = ar + br;
  return dx * dx + dy * dy < r * r;
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: FIELD.height / 2,
    facing: -Math.PI / 2, axeCooldown: 0, invulnerable: 0,
    gatherTarget: null, gatherProgress: 0, swing: 0, swingAngle: 0,
  };
  const trees = [];
  const rocks = [];
  const bushes = [];
  for (let i = 0; i < 40; i += 1) trees.push({ active: false, x: 0, y: 0, hits: 0 });
  for (let i = 0; i < 24; i += 1) rocks.push({ active: false, x: 0, y: 0, hits: 0 });
  for (let i = 0; i < 24; i += 1) bushes.push({ active: false, x: 0, y: 0, hits: 0 });
  const campfires = [];
  const shelters = [];
  const wolves = [];
  for (let i = 0; i < 8; i += 1) {
    wolves.push({ active: false, x: 0, y: 0, hp: 0, attackCooldown: 0, giveUp: 0, phase: 0 });
  }

  const state = {
    player,
    trees, rocks, bushes, campfires, shelters, wolves,
    status: 'title',
    health: VITALS.healthMax,
    hunger: VITALS.hungerMax,
    wood: 0, stone: 0, food: 2,
    day: 1,
    elapsed: 0,
    night: false,
    light: 1,
    gathered: 0,
    built: 0,
    wolvesDriven: 0,
    eaten: 0,
    damageTimer: 99,
    score: 0,
    best: 0,
    message: '',
    messageTimer: 0,
  };

  function scatter(list, count, max, minDist) {
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < 400) {
      tries += 1;
      const x = 60 + random() * (FIELD.width - 120);
      const y = 70 + random() * (FIELD.height - 140);
      if (dist2(x, y, FIELD.width / 2, FIELD.height / 2) < 110 * 110) continue;
      let ok = true;
      for (const pool of [trees, rocks, bushes]) {
        for (const r of pool) {
          if (r.active && dist2(x, y, r.x, r.y) < minDist * minDist) { ok = false; break; }
        }
        if (!ok) break;
      }
      if (!ok) continue;
      const slot = list.find((r) => !r.active);
      if (!slot) return;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.hits = max;
      placed += 1;
    }
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2;
    player.facing = -Math.PI / 2;
    player.axeCooldown = 0;
    player.invulnerable = 0;
    player.gatherTarget = null;
    player.gatherProgress = 0;
    player.swing = 0;
    for (const r of trees) r.active = false;
    for (const r of rocks) r.active = false;
    for (const r of bushes) r.active = false;
    for (const w of wolves) w.active = false;
    campfires.length = 0;
    shelters.length = 0;
    scatter(trees, 12, RESOURCE.treeChops, 64);
    scatter(rocks, 7, RESOURCE.rockHits, 70);
    scatter(bushes, 7, RESOURCE.bushPicks, 70);
    state.status = 'title';
    state.health = VITALS.healthMax;
    state.hunger = VITALS.hungerMax;
    state.wood = 0;
    state.stone = 0;
    state.food = 2;
    state.day = 1;
    state.elapsed = 0;
    state.night = false;
    state.light = 1;
    state.gathered = 0;
    state.built = 0;
    state.wolvesDriven = 0;
    state.eaten = 0;
    state.damageTimer = 99;
    state.score = 0;
    state.message = '';
    state.messageTimer = 0;
  }

  /** 0..1 light level: 1 in full day, ~0.12 in deep night, smooth at dusk/dawn. */
  function lightAt(elapsed) {
    const t = elapsed % DAY_LENGTH;
    const daySeconds = DAY_LENGTH * (13 / 24); // 06:00-19:00 is 13 of 24 hours
    const blend = 6;
    if (t < daySeconds - blend) return 1;
    if (t < daySeconds) {
      const k = (t - (daySeconds - blend)) / blend;
      return 1 - k * 0.88;
    }
    if (t < DAY_LENGTH - blend) return 0.12;
    const k = (t - (DAY_LENGTH - blend)) / blend;
    return 0.12 + k * 0.88;
  }

  function nearestResource(kind) {
    const pool = kind === 'tree' ? trees : kind === 'rock' ? rocks : bushes;
    let best = null;
    let bestD = Infinity;
    for (const r of pool) {
      if (!r.active || r.hits <= 0) continue;
      const d = dist2(player.x, player.y, r.x, r.y);
      if (d < bestD) { bestD = d; best = r; }
    }
    return best;
  }

  function spawnWolves() {
    const count = Math.min(WOLF.perNightBase + (state.day - 1), WOLF.perNightMax);
    for (let i = 0; i < count; i += 1) {
      const w = wolves.find((v) => !v.active);
      if (!w) return;
      const edge = Math.floor(random() * 4);
      if (edge === 0) { w.x = random() * FIELD.width; w.y = 30; }
      else if (edge === 1) { w.x = random() * FIELD.width; w.y = FIELD.height - 30; }
      else if (edge === 2) { w.x = 30; w.y = random() * FIELD.height; }
      else { w.x = FIELD.width - 30; w.y = random() * FIELD.height; }
      w.hp = WOLF.hp;
      w.attackCooldown = 0;
      w.giveUp = WOLF.giveUp;
      w.phase = random() * TAU;
      w.active = true;
    }
  }

  function dawnRespawn() {
    let placed = 0;
    const types = ['tree', 'rock', 'bush'];
    while (placed < RESOURCE.respawnPerDawn) {
      const kind = types[Math.floor(random() * types.length)];
      const pool = kind === 'tree' ? trees : kind === 'rock' ? rocks : bushes;
      const max = kind === 'tree' ? RESOURCE.maxTrees : kind === 'rock' ? RESOURCE.maxRocks : RESOURCE.maxBushes;
      const active = pool.filter((r) => r.active).length;
      if (active >= max) { placed += 1; continue; }
      const before = pool.filter((r) => r.active).length;
      scatter(pool, 1, kind === 'tree' ? RESOURCE.treeChops : kind === 'rock' ? RESOURCE.rockHits : RESOURCE.bushPicks, 64);
      if (pool.filter((r) => r.active).length > before) placed += 1;
      else placed += 1;
    }
  }

  function hurtPlayer(amount, events) {
    if (player.invulnerable > 0) return events;
    state.health = Math.max(0, state.health - amount);
    player.invulnerable = PLAYER.invulnerable;
    state.damageTimer = 0;
    events |= EVENT_HIT;
    if (state.health <= 0) {
      state.status = 'over';
      events |= EVENT_OVER;
    }
    return events;
  }

  function tryBuild(kind, events) {
    const needWood = kind === 'fire' ? BUILD.campfireWood : BUILD.shelterWood;
    const needStone = kind === 'fire' ? BUILD.campfireStone : BUILD.shelterStone;
    const list = kind === 'fire' ? campfires : shelters;
    if (list.length >= 1) {
      state.message = kind === 'fire' ? 'Campfire already built.' : 'Shelter already built.';
      state.messageTimer = 2;
      return events;
    }
    if (state.wood < needWood || state.stone < needStone) {
      state.message = `Need ${needWood} wood + ${needStone} stone.`;
      state.messageTimer = 2;
      return events;
    }
    state.wood -= needWood;
    state.stone -= needStone;
    const bx = clamp(player.x + Math.cos(player.facing) * 44, 40, FIELD.width - 40);
    const by = clamp(player.y + Math.sin(player.facing) * 44, 50, FIELD.height - 30);
    list.push({ x: bx, y: by });
    state.built += 1;
    state.message = kind === 'fire' ? 'Campfire built! Its light keeps wolves back.' : 'Shelter built! Survive the nights.';
    state.messageTimer = 3;
    return events | EVENT_BUILD;
  }

  function swingAxe(events) {
    if (player.axeCooldown > 0) return events;
    player.axeCooldown = PLAYER.axeCooldown;
    player.swing = 0.22;
    player.swingAngle = player.facing;
    for (const w of wolves) {
      if (!w.active) continue;
      const d = Math.sqrt(dist2(player.x, player.y, w.x, w.y));
      if (d > PLAYER.axeRange + WOLF.radius) continue;
      const a = angleTo(player.x, player.y, w.x, w.y);
      let diff = a - player.facing;
      while (diff > Math.PI) diff -= TAU;
      while (diff < -Math.PI) diff += TAU;
      if (Math.abs(diff) > PLAYER.axeArc) continue;
      w.hp -= PLAYER.axeDamage;
      if (w.hp <= 0) {
        w.active = false;
        state.wolvesDriven += 1;
        state.food += 2;
        state.message = 'Wolf driven off! +2 food.';
        state.messageTimer = 2;
        events |= EVENT_WOLF_DOWN;
      }
    }
    return events;
  }

  function gatherTick(dt, target, events) {
    if (!target || !target.active || target.hits <= 0) {
      player.gatherTarget = null;
      player.gatherProgress = 0;
      return events;
    }
    player.gatherProgress += dt;
    if (player.gatherProgress < PLAYER.gatherTime) return events;
    player.gatherProgress = 0;
    target.hits -= 1;
    state.gathered += 1;
    if (target === null) return events;
    if (trees.includes(target)) state.wood += 1;
    else if (rocks.includes(target)) state.stone += 1;
    else state.food += 1;
    if (target.hits <= 0) {
      target.active = false;
      player.gatherTarget = null;
    }
    return events | EVENT_GATHER;
  }

  /**
   * One fixed step. `input` is {mx, my, interact, attack, attackAngle, eat,
   * buildFire, buildShelter} — produced by input.js from keys/mouse, or by the
   * shot autopilot. Returns event bit flags.
   */
  function step(dt, input) {
    let events = 0;
    if (state.status !== 'play') return events;
    state.elapsed += dt;
    state.damageTimer += dt;
    if (state.messageTimer > 0) state.messageTimer -= dt;
    if (player.axeCooldown > 0) player.axeCooldown -= dt;
    if (player.invulnerable > 0) player.invulnerable -= dt;
    if (player.swing > 0) player.swing -= dt;

    const prevDay = state.day;
    const prevNight = state.night;
    state.day = Math.floor(state.elapsed / DAY_LENGTH) + 1;
    const daySeconds = DAY_LENGTH * (13 / 24);
    state.night = (state.elapsed % DAY_LENGTH) >= daySeconds;
    state.light = lightAt(state.elapsed);

    if (state.night && !prevNight) {
      spawnWolves();
      state.message = `Night ${state.day} — wolves are out. Stay near the fire!`;
      state.messageTimer = 3;
      events |= EVENT_NIGHT;
    }
    if (state.day > prevDay) {
      dawnRespawn();
      state.message = `Day ${state.day} — the sun is up.`;
      state.messageTimer = 3;
      events |= EVENT_DAWN;
      if (state.day >= WIN_DAY && shelters.length >= 1) {
        state.status = 'win';
        events |= EVENT_WIN;
        return events;
      }
    }

    // --- movement ---
    const mx = input.mx || 0;
    const my = input.my || 0;
    const len = Math.hypot(mx, my);
    if (len > 0.01) {
      const nx = mx / Math.max(1, len);
      const ny = my / Math.max(1, len);
      player.x = clamp(player.x + nx * PLAYER.speed * dt, 24, FIELD.width - 24);
      player.y = clamp(player.y + ny * PLAYER.speed * dt, 44, FIELD.height - 24);
      player.facing = Math.atan2(ny, nx);
    }
    if (input.attackAngle !== undefined && input.attackAngle !== null) {
      player.facing = input.attackAngle;
    }

    // --- hunger / health ---
    state.hunger = Math.max(0, state.hunger - VITALS.hungerDrain * dt);
    if (state.hunger <= 0) {
      state.health = Math.max(0, state.health - VITALS.starveDamage * dt);
      if (state.health <= 0) {
        state.status = 'over';
        return events | EVENT_OVER;
      }
    } else if (state.hunger >= VITALS.regenHungerMin && state.damageTimer > 5 && state.health < VITALS.healthMax) {
      state.health = Math.min(VITALS.healthMax, state.health + VITALS.regenRate * dt);
    }

    // --- eat ---
    if (input.eat && state.food > 0 && state.hunger < VITALS.hungerMax) {
      state.food -= 1;
      state.hunger = Math.min(VITALS.hungerMax, state.hunger + VITALS.berryFood);
      state.eaten += 1;
      events |= EVENT_EAT;
    }

    // --- build ---
    if (input.buildFire) events = tryBuild('fire', events);
    if (input.buildShelter) events = tryBuild('shelter', events);

    // --- gather ---
    if (input.interact) {
      if (!player.gatherTarget || !player.gatherTarget.active) {
        let best = null;
        let bestD = Infinity;
        for (const pool of [trees, rocks, bushes]) {
          for (const r of pool) {
            if (!r.active || r.hits <= 0) continue;
            const d = dist2(player.x, player.y, r.x, r.y);
            if (d < bestD) { bestD = d; best = r; }
          }
        }
        if (best && bestD < PLAYER.gatherRange * PLAYER.gatherRange) player.gatherTarget = best;
        else player.gatherTarget = null;
      }
      if (player.gatherTarget) events = gatherTick(dt, player.gatherTarget, events);
    } else {
      player.gatherTarget = null;
      player.gatherProgress = 0;
    }

    // --- axe ---
    if (input.attack) events = swingAxe(events);

    // --- wolves ---
    for (const w of wolves) {
      if (!w.active) continue;
      if (w.attackCooldown > 0) w.attackCooldown -= dt;
      w.giveUp -= dt;
      if (w.giveUp <= 0) { w.active = false; continue; }
      const dPlayer = Math.sqrt(dist2(w.x, w.y, player.x, player.y));
      // Campfire deterrent: wolves will not willingly enter the fire's light.
      let deterred = false;
      for (const f of campfires) {
        if (dist2(w.x, w.y, f.x, f.y) < BUILD.campfireDeter * BUILD.campfireDeter) { deterred = true; break; }
      }
      let tx = player.x;
      let ty = player.y;
      if (deterred) {
        // Pace around the fire at the edge of its light, waiting for a gap.
        const f = campfires[0];
        const a = angleTo(f.x, f.y, w.x, w.y) + dt * 0.35;
        tx = f.x + Math.cos(a) * (BUILD.campfireDeter + 18);
        ty = f.y + Math.sin(a) * (BUILD.campfireDeter + 18);
      }
      const d = Math.sqrt(dist2(w.x, w.y, tx, ty));
      if (d > 4) {
        const sp = deterred ? WOLF.speed * 0.55 : WOLF.speed;
        w.x += ((tx - w.x) / d) * sp * dt;
        w.y += ((ty - w.y) / d) * sp * dt;
      }
      if (!deterred && dPlayer < WOLF.attackRange + PLAYER.radius && w.attackCooldown <= 0) {
        w.attackCooldown = WOLF.attackCooldown;
        events = hurtPlayer(WOLF.damage, events);
        if (state.status !== 'play') return events;
      }
    }

    state.score = (state.day - 1) * 100 + state.gathered * 5 + state.wolvesDriven * 15 + state.built * 50;
    return events;
  }

  reset();
  return { state, reset, step, nearestResource, lightAt };
}

// Re-exported for shots.js: a fresh seeded RNG for a staged world.
export function freshRandom(seed) {
  return mulberry32(seed);
}
