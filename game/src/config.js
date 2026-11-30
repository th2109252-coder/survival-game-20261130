// Emberfall — Survive the Wilds. Every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day (dawn to dawn) in seconds of play. Day is light, night is dark. */
export const DAY_LENGTH = 90;
export const DAY_START = 6 * 3600; // the clock starts at 06:00
export const NIGHT_START = 19 * 3600; // dusk falls at 19:00
export const NIGHT_END = 6 * 3600; // dawn breaks at 06:00
/** Survive this many nights and wake on the morning after, with a shelter built, to win. */
export const WIN_DAY = 4;

export const PLAYER = {
  radius: 14,
  speed: 205,
  axeRange: 62,
  axeArc: 1.9,
  axeCooldown: 0.45,
  axeDamage: 1,
  gatherRange: 74,
  gatherTime: 0.55,
  invulnerable: 0.8,
};

export const VITALS = {
  healthMax: 100,
  hungerMax: 100,
  hungerDrain: 0.22, // per second; ~7.5 minutes to starve from full
  starveDamage: 1.6, // health per second while hunger is 0
  regenRate: 1.4, // health per second while well fed and unhurt
  regenHungerMin: 55,
  berryFood: 26,
  meatFood: 34,
};

export const RESOURCE = {
  treeWood: 3, // wood per tree (3 chops)
  treeChops: 3,
  rockStone: 3, // stone per rock (3 hits)
  rockHits: 3,
  bushBerries: 2, // berries per bush (2 picks)
  bushPicks: 2,
  respawnPerDawn: 4, // new resources sprouting each morning
  maxTrees: 14,
  maxRocks: 9,
  maxBushes: 9,
};

export const BUILD = {
  campfireWood: 5,
  campfireStone: 3,
  campfireLight: 230, // light radius at night
  campfireDeter: 150, // wolves will not willingly enter this radius
  shelterWood: 8,
  shelterStone: 4,
};

export const WOLF = {
  radius: 13,
  speed: 168,
  hp: 2,
  damage: 12,
  attackRange: 30,
  attackCooldown: 1.1,
  // wolves per night: 1 + (day - 1), capped
  perNightBase: 1,
  perNightMax: 4,
  // a wolf that cannot reach the player for this long gives up and leaves
  giveUp: 26,
};

export const PALETTE = {
  daySky: '#8ec9e8',
  duskSky: '#e8956d',
  nightSky: '#0d1526',
  grassDay: '#5da24a',
  grassDusk: '#6d7a3f',
  grassNight: '#1d2f22',
  dirt: '#8a6b46',
  dirtNight: '#3a2f26',
  tree: '#2e6b34',
  treeTrunk: '#6b4a2b',
  rock: '#8d9299',
  rockDark: '#5d6167',
  berry: '#c94f6d',
  bush: '#3f7d3a',
  player: '#e8b64c',
  playerShirt: '#3f6fb5',
  wolf: '#5a5f6b',
  wolfEye: '#ff5340',
  fire: '#ff9a2a',
  fireCore: '#ffd94a',
  shelterWood: '#7a5a34',
  shelterRoof: '#4a7a3d',
  panel: 'rgba(12, 18, 26, 0.78)',
  panelEdge: '#2c3a48',
  text: '#eef1f5',
  muted: '#9aa5b1',
  good: '#7ddc7d',
  warn: '#ffb347',
  bad: '#ff6b5e',
  heart: '#ff5d6c',
  hunger: '#ffb347',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall.best';

/** Fixed logical view used by input mapping. */
export const VIEW = { width: 1280, height: 720 };
