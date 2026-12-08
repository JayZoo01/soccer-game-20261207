// The screenshot scenes behind ?shot=cover|start|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (chase the ball, dribble at the goal, pass when
// pressed, shoot in range), so the frame is what a real match looks like
// and the same seed always gives the same frame.
import { PITCH, STEP } from './config.js';
import { EVENT_END, EVENT_GOAL } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 1.2;
const COVER_LIMIT_SECONDS = 150;
const GOAL_LIMIT_SECONDS = 150;
const END_LIMIT_SECONDS = 400;
const SHOOT_RANGE = 380;

/** The autopilot's input for the controlled player this step. */
function autopilot(state) {
  const me = state.players[state.controlled];
  const ball = state.ball;
  const gx = PITCH.right;
  const input = { mx: 0, my: 0, pass: false, shoot: false, sprint: false };
  const dx = ball.x - me.x;
  const dy = ball.y - me.y;
  const dBall = Math.hypot(dx, dy);
  if (ball.owner === me) {
    const dGoal = Math.hypot(gx - me.x, PITCH.cy - me.y);
    if (dGoal < SHOOT_RANGE && Math.abs(me.y - PITCH.cy) < 190) {
      input.shoot = true;
      // Aim at the far post: the side the keeper is not standing on.
      const gk = state.players.find((p) => p.team === 1 && p.role === 'GK');
      input.my = gk && gk.y > PITCH.cy ? -0.9 : 0.9;
      return input;
    }
    let nearestOpp = Infinity;
    for (const opp of state.players) {
      if (opp.team !== 0) nearestOpp = Math.min(nearestOpp, Math.hypot(opp.x - me.x, opp.y - me.y));
    }
    if (nearestOpp < 30) {
      input.pass = true;
      return input;
    }
    const tx = gx - me.x;
    const ty = PITCH.cy + (me.y < PITCH.cy ? -24 : 24) - me.y;
    const len = Math.hypot(tx, ty) || 1;
    input.mx = tx / len;
    input.my = ty / len;
    input.sprint = dGoal > 420;
    return input;
  }
  // Chase the ball, or its intercept point when it is moving.
  const speed = Math.hypot(ball.vx, ball.vy);
  const lead = speed > 200 ? Math.min(0.25, dBall / speed) : 0;
  const tx = ball.x + ball.vx * lead - me.x;
  const ty = ball.y + ball.vy * lead - me.y;
  const len = Math.hypot(tx, ty) || 1;
  input.mx = tx / len;
  input.my = ty / len;
  input.sprint = dBall > 130;
  return input;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * cover: freeze the moment a shot is flying at a goal. start: kickoff under
 * the title. goal: freeze just after a goal, mid-celebration. end: full time.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'start') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { mx: 0, my: 0, pass: false, shoot: false, sprint: false }, false);
    }
    return { screen: SCREEN_TITLE };
  }
  if (name === 'goal') {
    for (let i = 0; i < GOAL_LIMIT_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, autopilot(state), false);
      if (events & EVENT_GOAL) {
        for (let j = 0; j < 0.7 / STEP; j += 1) {
          world.step(STEP, { mx: 0, my: 0, pass: false, shoot: false, sprint: false }, false);
        }
        return { screen: SCREEN_PLAY };
      }
      if (events & EVENT_END) break;
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, autopilot(state), false);
      if (events & EVENT_END) break;
    }
    return { screen: SCREEN_OVER };
  }
  // cover (and anything else): a shot flying at a goal, or the striker
  // about to take one, or the liveliest mid-match frame the limit reaches.
  for (let i = 0; i < COVER_LIMIT_SECONDS / STEP; i += 1) {
    const events = world.step(STEP, autopilot(state), false);
    if (events & EVENT_END) break;
    const ball = state.ball;
    const speed = Math.hypot(ball.vx, ball.vy);
    const goalX = ball.vx > 0 ? PITCH.right : PITCH.left;
    const nearGoal = Math.abs(ball.x - goalX);
    // A shot leaves the boot at 800; a pass at 560 — the speed tells them
    // apart, so a cross-field pass never stages as the cover.
    const flyingAtGoal = speed > 650 && ((ball.vx > 0 && ball.x > PITCH.cx) || (ball.vx < 0 && ball.x < PITCH.cx));
    if (!ball.owner && nearGoal < 320 && flyingAtGoal) return { screen: SCREEN_PLAY };
    // A striker with the ball in range, keeper set, is the next best frame.
    const carrier = ball.owner;
    if (carrier && carrier.team === 0) {
      const dGoal = Math.hypot(PITCH.right - carrier.x, PITCH.cy - carrier.y);
      if (dGoal < 300 && Math.abs(carrier.y - PITCH.cy) < 160) return { screen: SCREEN_PLAY };
    }
  }
  return { screen: SCREEN_PLAY };
}
