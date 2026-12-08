// Floodlight Derby — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const VIEW = { width: 1280, height: 720 };

/** The pitch, in logical pixels. Goals sit just outside the left/right lines. */
export const PITCH = {
  left: 96,
  right: 1184,
  top: 130,
  bottom: 610,
  cx: 640,
  cy: 370,
};

/** Goal mouth height and how far the net sticks out past the goal line. */
export const GOAL = { mouth: 132, depth: 26 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Real seconds of play in a match; the clock shows them as 90 match minutes. */
export const MATCH_SECONDS = 150;
export const MATCH_MINUTES = 90;

/** How long a goal celebration and a dead-ball pause last, in seconds. */
export const GOAL_PAUSE = 1.6;
export const DEAD_PAUSE = 1.0;

export const PLAYER_R = 13;
export const BALL_R = 7;

export const PLAYER = {
  speed: 235,
  sprint: 318,
  gkSpeed: 268,
  accel: 1500,
  dribbleFactor: 0.88,
  /** Stamina: sprint drains this much per second, rest restores this much. */
  staminaDrain: 0.34,
  staminaRegen: 0.16,
  /** A sprint needs at least this much stamina left to start. */
  staminaFloor: 0.06,
};

export const BALL = {
  /** Exponential drag on a free ball, per second. */
  friction: 0.55,
  passSpeed: 560,
  shotSpeed: 800,
  maxSpeed: 920,
  /** A loose ball slower than this can be trapped by a nearby player. */
  trapSpeed: 430,
  /** How far ahead of its carrier the ball sits while dribbling. */
  dribbleLead: 20,
  /** A pass or shot lifts the ball this high (0..1) at its peak. */
  passLift: 0.3,
  shotLift: 0.65,
  /** Gravity on the ball's lift, in lift units per second squared. */
  liftGravity: 3.4,
};

export const TACKLE = {
  radius: 26,
  /** Chance a challenge wins the ball (seeded); a failed lunge leaves the defender beaten. */
  success: 0.55,
  /** Seconds a defender waits after a failed tackle before trying again. */
  cooldown: 1.1,
  /** Seconds a tackled carrier stumbles for. */
  stumble: 0.35,
};

/** The two clubs. Home attacks the right-hand goal, away the left. */
export const HOME = {
  name: 'Rovers',
  short: 'ROV',
  colour: '#e5484d',
  dark: '#8f1f24',
  trim: '#ffd166',
  gkColour: '#f2c94c',
};
export const AWAY = {
  name: 'United',
  short: 'UTD',
  colour: '#3b82f6',
  dark: '#1d4ed8',
  trim: '#eef1f5',
  gkColour: '#c084fc',
};

/** Formation spots (home, attacking right); away mirrors them across x = 640. */
export const FORMATION = [
  { role: 'GK', x: 128, y: 370 },
  { role: 'DF', x: 322, y: 256 },
  { role: 'DF', x: 322, y: 484 },
  { role: 'MF', x: 520, y: 370 },
  { role: 'FW', x: 700, y: 370 },
];

export const PALETTE = {
  arena: '#0a0f1e',
  stand: '#131c33',
  standEdge: '#1e2a4a',
  grassA: '#2f9e50',
  grassB: '#2a8f47',
  grassGlow: '#37b45e',
  line: 'rgba(255,255,255,0.92)',
  boardA: '#f2c94c',
  boardB: '#e5484d',
  boardC: '#3b82f6',
  boardD: '#f8fafc',
  text: '#f8fafc',
  muted: '#aeb8cc',
  panel: 'rgba(10,15,30,0.82)',
  gold: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'floodlight-derby.best';
