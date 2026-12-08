// Floodlight Derby — the match itself, with no drawing and no browser in it:
// players, the ball, possession, passing, shooting, tackles, restarts, the
// clock and the particles. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react (sounds, banners) without
// the world knowing about screens or sound. All randomness comes from the
// seeded generator passed in, so the same seed replays the same match.
import {
  AWAY, BALL, BALL_R, DEAD_PAUSE, FORMATION, GOAL, GOAL_PAUSE, HOME,
  MATCH_SECONDS, PITCH, PLAYER, STEP, TACKLE,
} from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_END = 2;
export const EVENT_KICK = 4;
export const EVENT_SAVE = 8;
export const EVENT_OUT = 16;
export const EVENT_TACKLE = 32;

const CONFETTI = ['#f2c94c', '#e5484d', '#3b82f6', '#f8fafc', '#37b45e', '#c084fc'];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The goal a team attacks: home shoots right, away shoots left. */
function attackGoalX(team) {
  return team === 0 ? PITCH.right : PITCH.left;
}

function goalSign(team) {
  return team === 0 ? 1 : -1;
}

export function createWorld(random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let index = 0; index < FORMATION.length; index += 1) {
      const spot = FORMATION[index];
      const x = team === 0 ? spot.x : PITCH.left + PITCH.right - spot.x;
      players.push({
        team,
        role: spot.role,
        num: index + 1,
        x,
        y: spot.y,
        vx: 0,
        vy: 0,
        hx: x,
        hy: spot.y,
        face: team === 0 ? 0 : Math.PI,
        stamina: 1,
        tackleCd: 0,
        stumble: 0,
        speed: spot.role === 'GK' ? PLAYER.gkSpeed : PLAYER.speed,
      });
    }
  }

  const ball = { x: PITCH.cx, y: PITCH.cy, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 0 };
  const state = {
    players,
    ball,
    score: [0, 0],
    clock: 0,
    phase: 'play',
    deadKind: null,
    deadTeam: 0,
    deadTimer: 0,
    deadSpot: { x: PITCH.cx, y: PITCH.cy },
    goalTimer: 0,
    goalTeam: 0,
    banner: '',
    excitement: 0,
    particles: [],
    trail: [],
    controlled: 4,
    time: 0,
  };

  function formationSpot(player) {
    return { x: player.hx, y: player.hy };
  }

  function placeKickoff(teamWithBall) {
    for (const player of players) {
      const spot = formationSpot(player);
      player.x = spot.x;
      player.y = spot.y;
      player.vx = 0;
      player.vy = 0;
      player.stumble = 0;
      player.tackleCd = 0;
      player.face = player.team === 0 ? 0 : Math.PI;
    }
    const kicker = players.find((p) => p.team === teamWithBall && p.role === 'FW');
    kicker.x = PITCH.cx - goalSign(teamWithBall) * 26;
    kicker.y = PITCH.cy;
    ball.x = PITCH.cx;
    ball.y = PITCH.cy;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.vz = 0;
    ball.owner = kicker;
    ball.lastTouch = teamWithBall;
    state.controlled = players.indexOf(kicker);
    state.trail.length = 0;
  }

  function reset() {
    state.score = [0, 0];
    state.clock = 0;
    state.phase = 'play';
    state.deadKind = null;
    state.deadTimer = 0;
    state.goalTimer = 0;
    state.banner = '';
    state.excitement = 0;
    state.particles.length = 0;
    state.trail.length = 0;
    placeKickoff(0);
  }

  function burst(x, y, count, colours, speed, life, size, gravity) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - speed * 0.35,
        life: life * (0.7 + random() * 0.6),
        maxLife: life,
        colour: colours[Math.floor(random() * colours.length)],
        size: size * (0.7 + random() * 0.6),
        gravity,
        spin: (random() - 0.5) * 12,
        angle: random() * Math.PI,
      });
    }
  }

  function kickDust(x, y) {
    burst(x, y, 5, ['rgba(255,255,255,0.5)', 'rgba(200,230,200,0.45)'], 60, 0.4, 3, -40);
  }

  /** Pick the best teammate to pass to: forward, open and reachable. */
  function pickPassTarget(carrier) {
    const gx = attackGoalX(carrier.team);
    const forwardX = gx - carrier.x;
    const forwardLen = Math.hypot(forwardX, PITCH.cy - carrier.y) || 1;
    const fx = forwardX / forwardLen;
    const fy = (PITCH.cy - carrier.y) / forwardLen;
    let best = null;
    let bestScore = -Infinity;
    for (const mate of players) {
      if (mate.team !== carrier.team || mate === carrier) continue;
      const dx = mate.x - carrier.x;
      const dy = mate.y - carrier.y;
      const d = Math.hypot(dx, dy);
      if (d < 30 || d > 720) continue;
      const forwardness = (dx * fx + dy * fy) / d;
      let nearestOpp = Infinity;
      for (const opp of players) {
        if (opp.team === carrier.team) continue;
        nearestOpp = Math.min(nearestOpp, dist(mate.x, mate.y, opp.x, opp.y));
      }
      const openness = clamp(nearestOpp / 260, 0, 1);
      const score = forwardness * 0.5 + openness * 0.35 + (1 - d / 720) * 0.15;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function doPass(carrier) {
    const target = pickPassTarget(carrier);
    if (!target) return false;
    const lead = 0.18;
    const tx = target.x + target.vx * lead;
    const ty = target.y + target.vy * lead;
    const d = dist(carrier.x, carrier.y, tx, ty) || 1;
    const travel = d / BALL.passSpeed;
    ball.owner = null;
    ball.vx = ((tx - carrier.x) / d) * BALL.passSpeed;
    ball.vy = ((ty - carrier.y) / d) * BALL.passSpeed;
    ball.z = 0.02;
    ball.vz = Math.sqrt(2 * BALL.liftGravity * BALL.passLift);
    ball.lastTouch = carrier.team;
    state.trail.length = 0;
    kickDust(carrier.x, carrier.y);
    return travel;
  }

  function doShoot(carrier, aimY) {
    const gx = attackGoalX(carrier.team);
    const targetY = aimY !== undefined
      ? aimY
      : PITCH.cy + (ball.y > PITCH.cy ? -1 : 1) * (GOAL.mouth * 0.28);
    const dx = gx - carrier.x;
    const dy = targetY - carrier.y;
    const d = Math.hypot(dx, dy) || 1;
    ball.owner = null;
    ball.vx = (dx / d) * BALL.shotSpeed;
    ball.vy = (dy / d) * BALL.shotSpeed;
    ball.z = 0.02;
    ball.vz = Math.sqrt(2 * BALL.liftGravity * BALL.shotLift);
    ball.lastTouch = carrier.team;
    state.trail.length = 0;
    kickDust(carrier.x, carrier.y);
    return true;
  }

  function startDead(kind, team, spot) {
    state.phase = 'dead';
    state.deadKind = kind;
    state.deadTeam = team;
    state.deadSpot = { x: spot.x, y: spot.y };
    state.deadTimer = DEAD_PAUSE;
    const names = ['ROV', 'UTD'];
    state.banner = kind === 'throw'
      ? `THROW-IN — ${team === 0 ? HOME.name : AWAY.name}`
      : kind === 'corner'
        ? `CORNER — ${team === 0 ? HOME.name : AWAY.name}`
        : `GOAL KICK — ${team === 0 ? HOME.name : AWAY.name}`;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.z = 0;
    ball.x = clamp(ball.x, PITCH.left, PITCH.right);
    ball.y = clamp(ball.y, PITCH.top, PITCH.bottom);
    return EVENT_OUT;
  }

  function nearestOutfield(team, x, y) {
    let best = null;
    let bestD = Infinity;
    for (const player of players) {
      if (player.team !== team || player.role === 'GK') continue;
      const d = dist(player.x, player.y, x, y);
      if (d < bestD) {
        bestD = d;
        best = player;
      }
    }
    return best;
  }

  function resumeDead() {
    const spot = state.deadSpot;
    ball.x = spot.x;
    ball.y = spot.y;
    ball.vx = 0;
    ball.vy = 0;
    let taker;
    if (state.deadKind === 'goalkick') {
      taker = players.find((p) => p.team === state.deadTeam && p.role === 'GK');
    } else {
      taker = nearestOutfield(state.deadTeam, spot.x, spot.y);
    }
    if (taker) {
      // Stand the taker just infield of the ball, facing upfield.
      if (state.deadKind === 'throw') {
        taker.x = spot.x;
        taker.y = spot.y + (spot.y <= PITCH.cy ? 22 : -22);
        taker.face = spot.y <= PITCH.cy ? Math.PI / 2 : -Math.PI / 2;
      } else if (state.deadKind === 'corner') {
        taker.x = spot.x + (spot.x < PITCH.cx ? 20 : -20);
        taker.y = spot.y + (spot.y < PITCH.cy ? 20 : -20);
        taker.face = Math.atan2(PITCH.cy - taker.y, PITCH.cx - taker.x);
      } else {
        taker.x = spot.x;
        taker.y = spot.y;
        taker.face = goalSign(state.deadTeam) >= 0 ? 0 : Math.PI;
      }
      ball.owner = taker;
      ball.lastTouch = state.deadTeam;
    }
    state.phase = 'play';
    state.banner = '';
    state.deadKind = null;
  }

  function startGoal(team) {
    state.score[team] += 1;
    state.phase = 'goal';
    state.goalTimer = GOAL_PAUSE;
    state.goalTeam = team;
    state.banner = 'GOAL!';
    state.excitement = 1;
    const gx = attackGoalX(team);
    burst(gx, PITCH.cy, 52, CONFETTI, 260, 1.5, 5, 300);
    burst(gx, PITCH.cy - 60, 24, CONFETTI, 200, 1.3, 4, 300);
    burst(gx, PITCH.cy + 60, 24, CONFETTI, 200, 1.3, 4, 300);
    ball.owner = null;
    ball.vx = 0;
    ball.vy = 0;
    return EVENT_GOAL;
  }

  /** Goal-line and touchline handling for a free ball. Returns an event or 0. */
  function checkLines(prevX, prevY) {
    const mouthTop = PITCH.cy - GOAL.mouth / 2;
    const mouthBottom = PITCH.cy + GOAL.mouth / 2;
    const inMouth = ball.y > mouthTop && ball.y < mouthBottom;
    // Crossing the left or right goal line.
    if (prevX >= PITCH.left && ball.x < PITCH.left) {
      if (inMouth) return startGoal(1);
      return startDead(ball.lastTouch === 1 ? 'goalkick' : 'corner', ball.lastTouch === 1 ? 0 : 1, {
        x: ball.lastTouch === 1 ? PITCH.left + 70 : PITCH.left + 14,
        y: ball.lastTouch === 1 ? PITCH.cy : (ball.y < PITCH.cy ? PITCH.top + 14 : PITCH.bottom - 14),
      });
    }
    if (prevX <= PITCH.right && ball.x > PITCH.right) {
      if (inMouth) return startGoal(0);
      return startDead(ball.lastTouch === 0 ? 'goalkick' : 'corner', ball.lastTouch === 0 ? 1 : 0, {
        x: ball.lastTouch === 0 ? PITCH.right - 70 : PITCH.right - 14,
        y: ball.lastTouch === 0 ? PITCH.cy : (ball.y < PITCH.cy ? PITCH.top + 14 : PITCH.bottom - 14),
      });
    }
    // Crossing a touchline.
    if (prevY >= PITCH.top && ball.y < PITCH.top) {
      return startDead('throw', 1 - ball.lastTouch, {
        x: clamp(ball.x, PITCH.left + 40, PITCH.right - 40), y: PITCH.top,
      });
    }
    if (prevY <= PITCH.bottom && ball.y > PITCH.bottom) {
      return startDead('throw', 1 - ball.lastTouch, {
        x: clamp(ball.x, PITCH.left + 40, PITCH.right - 40), y: PITCH.bottom,
      });
    }
    return 0;
  }

  /** Steer a player toward (tx, ty) at up to `speed`, with acceleration. */
  function moveToward(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) {
      player.vx *= Math.max(0, 1 - 8 * dt);
      player.vy *= Math.max(0, 1 - 8 * dt);
      return;
    }
    const want = Math.min(speed, d * 6);
    const wvx = (dx / d) * want;
    const wvy = (dy / d) * want;
    player.vx += clamp(wvx - player.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
    player.vy += clamp(wvy - player.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
    if (Math.hypot(player.vx, player.vy) > 4) {
      player.face = Math.atan2(player.vy, player.vx);
    }
  }

  function integrate(player, dt) {
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = clamp(player.x, PITCH.left - 6, PITCH.right + 6);
    player.y = clamp(player.y, PITCH.top - 6, PITCH.bottom + 6);
    if (player.tackleCd > 0) player.tackleCd -= dt;
    if (player.stumble > 0) player.stumble -= dt;
  }

  function speedOf(player, sprinting) {
    let speed = player.speed;
    if (sprinting && player.stamina > PLAYER.staminaFloor) speed = PLAYER.sprint;
    if (player.role !== 'GK') speed *= 0.88 + player.stamina * 0.12;
    if (player.stumble > 0) speed *= 0.45;
    return speed;
  }

  /** The goalkeeper: hold the line, track the ball, and dive at fast shots. */
  function aiGoalkeeper(player, dt) {
    const goalX = player.team === 0 ? PITCH.left : PITCH.right;
    const inward = goalSign(player.team);
    // Hold between the ball and the centre of the goal: a keeper who stands
    // on the ball's line saves everything, and one who stands central is
    // beaten to either corner.
    let tx = goalX + inward * 22;
    let ty = clamp(PITCH.cy + (ball.y - PITCH.cy) * 0.45, PITCH.cy - 50, PITCH.cy + 50);
    const towardGoal = ball.vx * -inward > 380 && Math.abs(ball.x - goalX) < 220;
    if (towardGoal) {
      const t = clamp(Math.abs(ball.x - goalX) / Math.max(1, Math.abs(ball.vx)), 0, 0.5);
      const crossY = ball.y + ball.vy * t;
      // The dive reads the shot late and imperfectly: a fixed wobble on the
      // predicted crossing point, so a well-placed corner beats it.
      const wobble = 30 * Math.sin(ball.vy * 0.05 + ball.y * 0.13);
      tx = goalX + inward * 14;
      ty = clamp(crossY + wobble, PITCH.cy - GOAL.mouth / 2, PITCH.cy + GOAL.mouth / 2);
      moveToward(player, tx, ty, PLAYER.gkSpeed * 1.15, dt);
    } else if (ball.owner === player) {
      // A keeper with the ball plays it out to a defender at once.
      doPass(player);
      moveToward(player, tx, ty, PLAYER.gkSpeed, dt);
    } else {
      moveToward(player, tx, ty, PLAYER.gkSpeed, dt);
    }
  }

  function aiOutfield(player, dt) {
    const hasBall = ball.owner !== null && ball.owner.team === player.team;
    const carrier = ball.owner;
    const ownGoalX = player.team === 0 ? PITCH.left : PITCH.right;
    if (carrier === player) {
      // With the ball: drive at the goal, pass when pressed, shoot in range.
      const gx = attackGoalX(player.team);
      const dGoal = dist(player.x, player.y, gx, PITCH.cy);
      let nearestOpp = Infinity;
      for (const opp of players) {
        if (opp.team !== player.team) nearestOpp = Math.min(nearestOpp, dist(player.x, player.y, opp.x, opp.y));
      }
      if (dGoal < 320 && Math.abs(player.y - PITCH.cy) < 180) {
        // Aim at the far post: the side the keeper is not standing on.
        const gk = players.find((p) => p.team !== player.team && p.role === 'GK');
        const aimY = PITCH.cy + (gk && gk.y > PITCH.cy ? -58 : 58);
        doShoot(player, aimY);
        return EVENT_KICK;
      }
      if (nearestOpp < 28) {
        if (doPass(player) !== false) return EVENT_KICK;
        return 0;
      }
      const bias = player.y < PITCH.cy ? -30 : 30;
      moveToward(player, gx, PITCH.cy + bias, speedOf(player, nearestOpp > 70) * 0.95, dt);
      return 0;
    }
    if (hasBall) {
      // Support: hold shape, shifted toward the ball and upfield.
      const shift = 0.35;
      const tx = clamp(player.hx + (ball.x - player.hx) * shift + goalSign(player.team) * 50, PITCH.left + 20, PITCH.right - 20);
      const ty = clamp(player.hy + (ball.y - player.hy) * shift, PITCH.top + 20, PITCH.bottom - 20);
      moveToward(player, tx, ty, speedOf(player, false) * 0.85, dt);
      return 0;
    }
    if (!carrier) {
      // Loose ball: the nearest outfield of each team races for it, so a
      // pass is met and a tackle's loose ball is contested, not watched.
      const mates = players.filter((p) => p.team === player.team && p.role !== 'GK');
      let nearest = mates[0];
      for (const mate of mates) {
        if (dist(mate.x, mate.y, ball.x, ball.y) < dist(nearest.x, nearest.y, ball.x, ball.y)) nearest = mate;
      }
      if (nearest === player) {
        const speed = Math.hypot(ball.vx, ball.vy);
        const lead = speed > 60 ? clamp(dist(player.x, player.y, ball.x, ball.y) / speed, 0, 0.4) : 0;
        moveToward(player, ball.x + ball.vx * lead, ball.y + ball.vy * lead, speedOf(player, true), dt);
      } else {
        moveToward(player, player.hx, player.hy, speedOf(player, false) * 0.8, dt);
      }
      return 0;
    }
    // Defending: the nearest outfield presses, the next contains, the rest mark.
    const outfield = players.filter((p) => p.team === player.team && p.role !== 'GK');
    const sorted = [...outfield].sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    const rank = sorted.indexOf(player);
    if (carrier && rank === 0) {
      moveToward(player, carrier.x + carrier.vx * 0.1, carrier.y + carrier.vy * 0.1, speedOf(player, true) * 0.98, dt);
    } else if (carrier && rank === 1) {
      const mx = (carrier.x + ownGoalX) / 2;
      const my = (carrier.y + PITCH.cy) / 2;
      moveToward(player, mx, my, speedOf(player, false) * 0.9, dt);
    } else {
      // Mark the nearest opponent, goalside of them.
      let mark = null;
      let markD = Infinity;
      for (const opp of players) {
        if (opp.team === player.team || opp.role === 'GK') continue;
        const d = dist(player.x, player.y, opp.x, opp.y);
        if (d < markD) {
          markD = d;
          mark = opp;
        }
      }
      if (mark) {
        const dx = ownGoalX - mark.x;
        const dy = PITCH.cy - mark.y;
        const d = Math.hypot(dx, dy) || 1;
        moveToward(player, mark.x + (dx / d) * 26, mark.y + (dy / d) * 26, speedOf(player, false) * 0.85, dt);
      } else {
        moveToward(player, player.hx, player.hy, speedOf(player, false) * 0.8, dt);
      }
    }
    return 0;
  }

  function updateControlled(player, input, dt) {
    const mx = input.mx || 0;
    const my = input.my || 0;
    const moving = mx !== 0 || my !== 0;
    const wantSprint = input.sprint && moving;
    if (wantSprint && player.stamina > 0) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
    else player.stamina = Math.min(1, player.stamina + PLAYER.staminaRegen * dt);
    const sprinting = wantSprint && player.stamina > 0;
    let speed = speedOf(player, sprinting);
    if (ball.owner === player) speed *= PLAYER.dribbleFactor;
    if (moving) {
      const len = Math.hypot(mx, my) || 1;
      const wvx = (mx / len) * speed;
      const wvy = (my / len) * speed;
      player.vx += clamp(wvx - player.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
      player.vy += clamp(wvy - player.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
      player.face = Math.atan2(my, mx);
    } else {
      player.vx *= Math.max(0, 1 - 8 * dt);
      player.vy *= Math.max(0, 1 - 8 * dt);
    }
    if (ball.owner === player) {
      if (input.shoot) {
        const aimY = PITCH.cy + clamp(my, -1, 1) * 58;
        doShoot(player, aimY);
        return EVENT_KICK;
      }
      if (input.pass) {
        if (doPass(player) !== false) return EVENT_KICK;
      }
    }
    return 0;
  }

  function updateBall(dt) {
    if (ball.owner) {
      const owner = ball.owner;
      const fx = Math.cos(owner.face);
      const fy = Math.sin(owner.face);
      ball.x = owner.x + fx * BALL.dribbleLead;
      ball.y = owner.y + fy * BALL.dribbleLead;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      ball.z = 0;
      ball.vz = 0;
      return 0;
    }
    const prevX = ball.x;
    const prevY = ball.y;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const drag = Math.exp(-BALL.friction * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    if (ball.z > 0 || ball.vz !== 0) {
      ball.z += ball.vz * dt;
      ball.vz -= BALL.liftGravity * dt;
      if (ball.z <= 0) {
        ball.z = 0;
        ball.vz = 0;
      }
    }
    // Goal posts: small circles the ball bounces off.
    const mouthTop = PITCH.cy - GOAL.mouth / 2;
    const mouthBottom = PITCH.cy + GOAL.mouth / 2;
    for (const px of [PITCH.left, PITCH.right]) {
      for (const py of [mouthTop, mouthBottom]) {
        const dx = ball.x - px;
        const dy = ball.y - py;
        const d = Math.hypot(dx, dy);
        if (d < BALL_R + 5 && d > 0.01) {
          const nx = dx / d;
          const ny = dy / d;
          const dot = ball.vx * nx + ball.vy * ny;
          if (dot < 0) {
            ball.vx -= 2 * dot * nx;
            ball.vy -= 2 * dot * ny;
            ball.vx *= 0.7;
            ball.vy *= 0.7;
            ball.x = px + nx * (BALL_R + 5);
            ball.y = py + ny * (BALL_R + 5);
            return EVENT_KICK;
          }
        }
      }
    }
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 350) {
      state.trail.push({ x: ball.x, y: ball.y });
      if (state.trail.length > 7) state.trail.shift();
    } else if (state.trail.length > 0) {
      state.trail.shift();
    }
    return checkLines(prevX, prevY);
  }

  function updatePossession() {
    let events = 0;
    if (ball.owner) return events;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > BALL.trapSpeed) {
      // A fast ball can still be saved by a keeper in its path, but only
      // when it is actually threatening the goal: a pass across the box is
      // left alone. A rising ball is parried, a low one is held.
      for (const player of players) {
        if (player.role !== 'GK') continue;
        const goalX = player.team === 0 ? PITCH.left : PITCH.right;
        const inward = goalSign(player.team);
        const threatening = ball.vx * -inward > 250 && Math.abs(ball.x - goalX) < 130;
        if (threatening && dist(player.x, player.y, ball.x, ball.y) < 24 && ball.z < 0.55) {
          ball.vx = -ball.vx * 0.4;
          ball.vy = ball.vy * 0.3 + (PITCH.cy - ball.y) * 1.2;
          ball.vz = 0.4;
          ball.lastTouch = player.team;
          return EVENT_SAVE;
        }
      }
      return events;
    }
    let best = null;
    let bestD = 19;
    for (const player of players) {
      const d = dist(player.x, player.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = player;
      }
    }
    if (best) {
      ball.owner = best;
      ball.lastTouch = best.team;
      ball.vx = 0;
      ball.vy = 0;
      state.trail.length = 0;
    }
    return events;
  }

  function updateTackles() {
    const carrier = ball.owner;
    if (!carrier || ball.z > 0.3) return 0;
    for (const opp of players) {
      if (opp.team === carrier.team || opp.tackleCd > 0) continue;
      if (dist(opp.x, opp.y, carrier.x, carrier.y) < TACKLE.radius) {
        opp.tackleCd = TACKLE.cooldown;
        if (random() >= TACKLE.success) {
          // A failed lunge: the defender is beaten and stumbles past.
          opp.stumble = 0.5;
          return 0;
        }
        carrier.stumble = TACKLE.stumble;
        ball.owner = null;
        const angle = Math.atan2(carrier.y - opp.y, carrier.x - opp.x) + (random() - 0.5) * 1.2;
        ball.vx = Math.cos(angle) * 240;
        ball.vy = Math.sin(angle) * 240;
        ball.lastTouch = opp.team;
        kickDust(carrier.x, carrier.y);
        return EVENT_TACKLE;
      }
    }
    return 0;
  }

  function switchControlled() {
    const home = players.filter((p) => p.team === 0 && p.role !== 'GK');
    if (ball.owner && ball.owner.team === 0) {
      state.controlled = players.indexOf(ball.owner);
      return;
    }
    const current = players[state.controlled];
    let best = current;
    let bestD = dist(current.x, current.y, ball.x, ball.y);
    for (const player of home) {
      const d = dist(player.x, player.y, ball.x, ball.y);
      if (d < bestD - 25) {
        bestD = d;
        best = player;
      }
    }
    state.controlled = players.indexOf(best);
  }

  function step(dt, input, attract) {
    state.time += dt;
    state.excitement = Math.max(0, state.excitement - 0.45 * dt);
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
    }
    if (attract) {
      for (const player of players) {
        const spot = formationSpot(player);
        moveToward(player, spot.x, spot.y, 40, dt);
        integrate(player, dt);
      }
      ball.x = PITCH.cx;
      ball.y = PITCH.cy;
      return 0;
    }
    if (state.phase === 'over') return 0;
    if (state.phase === 'goal') {
      state.goalTimer -= dt;
      for (const player of players) {
        if (player.team === state.goalTeam && player.role !== 'GK') {
          moveToward(player, ball.x, ball.y, 60, dt);
          integrate(player, dt);
        }
      }
      if (state.goalTimer <= 0) {
        state.banner = '';
        placeKickoff(1 - state.goalTeam);
        state.phase = 'play';
      }
      return 0;
    }
    if (state.phase === 'dead') {
      state.deadTimer -= dt;
      for (const player of players) {
        const spot = formationSpot(player);
        moveToward(player, spot.x, spot.y, 120, dt);
        integrate(player, dt);
      }
      if (state.deadTimer <= 0) resumeDead();
      return 0;
    }
    // Play.
    state.clock += dt;
    if (state.clock >= MATCH_SECONDS) {
      state.clock = MATCH_SECONDS;
      state.phase = 'over';
      state.banner = '';
      return EVENT_END;
    }
    switchControlled();
    let events = 0;
    for (let i = 0; i < players.length; i += 1) {
      const player = players[i];
      if (i === state.controlled) events |= updateControlled(player, input, dt);
      else if (player.role === 'GK') aiGoalkeeper(player, dt);
      else events |= aiOutfield(player, dt);
      integrate(player, dt);
    }
    events |= updateTackles();
    events |= updateBall(dt);
    if (state.phase === 'play') events |= updatePossession();
    if (Math.abs(ball.x - attackGoalX(0)) < 220 || Math.abs(ball.x - attackGoalX(1)) < 220) {
      state.excitement = Math.max(state.excitement, 0.35);
    }
    return events;
  }

  return { state, reset, kickoff: placeKickoff, step };
}
