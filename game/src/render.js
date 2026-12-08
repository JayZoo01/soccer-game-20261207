// Floodlight Derby — everything the eye sees, and nothing the rules need:
// a floodlit night pitch with mown stripes, stands full of supporters,
// advertising boards, two goals with nets, readable kits, a ball that lifts
// off the grass on a shot, and the scoreboard, clock and banners. All
// randomness comes from a fixed-seed generator, so a staged scene renders
// the same frame every time.
import {
  AWAY, FONT, GOAL, GOAL_PAUSE, HOME, MATCH_MINUTES, MATCH_SECONDS,
  PALETTE, PITCH, VIEW,
} from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

const BOARDS = ['DERBY COLA', 'NOVA SPORT', 'ORBIT TV', 'KICKFLIP', 'PIXL ENERGY', 'MAKE.FUN'];
const BOARD_COLOURS = ['#f2c94c', '#e5484d', '#3b82f6', '#f8fafc', '#37b45e', '#c084fc'];
const CROWD_COLOURS = [
  '#e5484d', '#3b82f6', '#f2c94c', '#f8fafc', '#37b45e', '#c084fc',
  '#f59e0b', '#14b8a6', '#f472b6', '#a3e635', '#fb923c', '#94a3b8',
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function lighten(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + amount);
  const g = Math.min(255, ((n >> 8) & 255) + amount);
  const b = Math.min(255, (n & 255) + amount);
  return `rgb(${r},${g},${b})`;
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');
  const random = createRandom(20261208);

  // The crowd is fixed at boot: seat, shirt and twinkle phase per supporter.
  const crowd = [];
  function fillStand(y0, y1, count) {
    for (let i = 0; i < count; i += 1) {
      crowd.push({
        x: 36 + random() * (VIEW.width - 72),
        y: y0 + random() * (y1 - y0),
        colour: CROWD_COLOURS[Math.floor(random() * CROWD_COLOURS.length)],
        phase: random() * Math.PI * 2,
        size: 2.2 + random() * 2.2,
      });
    }
  }
  fillStand(64, 112, 1050);
  fillStand(628, 706, 950);

  function drawArena(state) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, '#0d1526');
    g.addColorStop(0.5, '#0a0f1e');
    g.addColorStop(1, '#0a0e1a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Floodlight glow from the four corners.
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, y] of [[70, 60], [1210, 60], [70, 660], [1210, 660]]) {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 260);
      glow.addColorStop(0, 'rgba(255,246,200,0.13)');
      glow.addColorStop(1, 'rgba(255,246,200,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 260, y - 260, 520, 520);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawStands(state) {
    for (const [y0, y1] of [[58, 116], [622, 710]]) {
      ctx.fillStyle = PALETTE.stand;
      ctx.fillRect(28, y0, VIEW.width - 56, y1 - y0);
      ctx.strokeStyle = PALETTE.standEdge;
      ctx.lineWidth = 2;
      ctx.strokeRect(28, y0, VIEW.width - 56, y1 - y0);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      for (let y = y0 + 9; y < y1; y += 9) {
        ctx.beginPath();
        ctx.moveTo(30, y);
        ctx.lineTo(VIEW.width - 30, y);
        ctx.stroke();
      }
    }
    const wave = state.excitement;
    for (const dot of crowd) {
      const twinkle = 0.6 + 0.4 * Math.sin(state.time * 1.6 + dot.phase);
      const jump = wave > 0.05 ? Math.sin(dot.x * 0.02 - state.time * 7) * wave * 5 : 0;
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = dot.colour;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y + jump, dot.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawBoards() {
    const strips = [
      { y: 118, h: 12 },
      { y: 610, h: 12 },
    ];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 9px ${FONT}`;
    for (const strip of strips) {
      const segW = (PITCH.right - PITCH.left) / BOARDS.length;
      for (let i = 0; i < BOARDS.length; i += 1) {
        const x = PITCH.left + i * segW;
        ctx.fillStyle = BOARD_COLOURS[i];
        ctx.fillRect(x, strip.y, segW, strip.h);
        ctx.fillStyle = '#0a0f1e';
        ctx.fillText(BOARDS[i], x + segW / 2, strip.y + strip.h / 2 + 0.5);
      }
    }
  }

  function drawPitch() {
    // Mown stripes, lit brighter toward the middle.
    const stripeW = (PITCH.right - PITCH.left) / 12;
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
    }
    const glow = ctx.createRadialGradient(PITCH.cx, PITCH.cy, 60, PITCH.cx, PITCH.cy, 620);
    glow.addColorStop(0, 'rgba(255,255,210,0.10)');
    glow.addColorStop(1, 'rgba(255,255,210,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    // Chalk lines.
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    ctx.beginPath();
    ctx.moveTo(PITCH.cx, PITCH.top);
    ctx.lineTo(PITCH.cx, PITCH.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.cx, PITCH.cy, 72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(PITCH.cx, PITCH.cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty and goal areas, spots and arcs, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.left : PITCH.right;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(
        side === 0 ? x0 : x0 - 150, PITCH.cy - 130, 150, 260,
      );
      ctx.strokeRect(
        side === 0 ? x0 : x0 - 62, PITCH.cy - 76, 62, 152,
      );
      ctx.beginPath();
      ctx.arc(x0 + dir * 108, PITCH.cy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x0 + dir * 108, PITCH.cy, 62, side === 0 ? -0.96 : Math.PI - 0.96, side === 0 ? 0.96 : Math.PI + 0.96);
      ctx.stroke();
    }
    // Corner arcs: a quarter circle facing infield, not a full ring.
    for (const [cx, cy, a0] of [
      [PITCH.left, PITCH.top, 0],
      [PITCH.right, PITCH.top, Math.PI / 2],
      [PITCH.right, PITCH.bottom, Math.PI],
      [PITCH.left, PITCH.bottom, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  function drawGoals() {
    const mouthTop = PITCH.cy - GOAL.mouth / 2;
    const mouthBottom = PITCH.cy + GOAL.mouth / 2;
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.left : PITCH.right;
      const dir = side === 0 ? -1 : 1;
      // Net: a shallow box behind the line, with a mesh.
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(
        side === 0 ? x0 - GOAL.depth : x0, mouthTop, GOAL.depth, GOAL.mouth,
      );
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (let y = mouthTop + 8; y < mouthBottom; y += 9) {
        ctx.beginPath();
        ctx.moveTo(side === 0 ? x0 - GOAL.depth : x0, y);
        ctx.lineTo(x0, y);
        ctx.stroke();
      }
      for (let x = (side === 0 ? x0 - GOAL.depth + 8 : x0 + 8); side === 0 ? x < x0 : x < x0 + GOAL.depth; x += 9) {
        ctx.beginPath();
        ctx.moveTo(x, mouthTop);
        ctx.lineTo(x, mouthBottom);
        ctx.stroke();
      }
      // Posts.
      ctx.fillStyle = '#ffffff';
      for (const py of [mouthTop, mouthBottom]) {
        ctx.beginPath();
        ctx.arc(x0, py, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x0, mouthTop);
      ctx.lineTo(x0 + dir * GOAL.depth, mouthTop);
      ctx.moveTo(x0, mouthBottom);
      ctx.lineTo(x0 + dir * GOAL.depth, mouthBottom);
      ctx.stroke();
    }
  }

  function drawTrail(state) {
    const ball = state.ball;
    for (let i = 0; i < state.trail.length; i += 1) {
      const p = state.trail[i];
      ctx.globalAlpha = (i / state.trail.length) * 0.28;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawBall(state) {
    const ball = state.ball;
    const lift = ball.z * 26;
    // Ground shadow shrinks as the ball rises.
    ctx.fillStyle = `rgba(0,0,0,${0.4 - ball.z * 0.22})`;
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 4, 8 - ball.z * 3, 3.5 - ball.z * 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
    const r = 7 * (1 + ball.z * 0.28);
    const by = ball.y - lift;
    const g = ctx.createRadialGradient(ball.x - 2, by - 3, 1, ball.x, by, r + 1);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#c9ced6');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ball.x, by, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Pentagons: a centre dot and three around it, so it reads as a ball.
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(ball.x, by, 1.8, 0, Math.PI * 2);
    ctx.fill();
    for (const a of [0.3, 2.4, 4.5]) {
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * r * 0.55, by + Math.sin(a) * r * 0.55, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayers(state) {
    const controlled = state.players[state.controlled];
    for (const player of state.players) {
      const kit = player.team === 0 ? HOME : AWAY;
      const colour = player.role === 'GK' ? kit.gkColour : kit.colour;
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(player.x, player.y + 7, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Controlled ring and marker.
      if (player === controlled) {
        const pulse = 17 + Math.sin(state.time * 5) * 1.5;
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(player.x, player.y, pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.moveTo(player.x, player.y - 26);
        ctx.lineTo(player.x - 6, player.y - 34);
        ctx.lineTo(player.x + 6, player.y - 34);
        ctx.closePath();
        ctx.fill();
      }
      // Body.
      const g = ctx.createRadialGradient(player.x - 4, player.y - 5, 2, player.x, player.y, 14);
      g.addColorStop(0, lighten(colour, 70));
      g.addColorStop(1, colour);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = kit.dark;
      ctx.lineWidth = 2;
      ctx.stroke();
      // Facing tick.
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.lineTo(player.x + Math.cos(player.face) * 12, player.y + Math.sin(player.face) * 12);
      ctx.stroke();
      // Shirt number.
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(player.num), player.x, player.y + 0.5);
      // Stamina bar under the controlled player, when it is not full.
      if (player === controlled && player.stamina < 0.999) {
        const w = 36;
        const x = player.x - w / 2;
        const y = player.y + 19;
        ctx.fillStyle = 'rgba(10,15,30,0.75)';
        roundRect(ctx, x - 1, y - 1, w + 2, 6, 3);
        ctx.fill();
        ctx.fillStyle = player.stamina > 0.5 ? '#37b45e' : player.stamina > 0.25 ? '#f2c94c' : '#e5484d';
        roundRect(ctx, x, y, w * player.stamina, 4, 2);
        ctx.fill();
      }
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.colour;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function clockText(state) {
    const minutes = (state.clock / MATCH_SECONDS) * MATCH_MINUTES;
    const mm = Math.floor(minutes);
    const ss = Math.floor((minutes - mm) * 60);
    return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }

  function drawScoreboard(state) {
    const w = 330;
    const h = 44;
    const x = PITCH.cx - w / 2;
    const y = 8;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242,201,76,0.7)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, w, h, 10);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Home chip, score, away chip, clock.
    ctx.fillStyle = HOME.colour;
    roundRect(ctx, x + 10, y + 9, 52, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 15px ${FONT}`;
    ctx.fillText(HOME.short, x + 36, y + 23);
    ctx.fillStyle = AWAY.colour;
    roundRect(ctx, x + w - 62, y + 9, 52, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(AWAY.short, x + w - 36, y + 23);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText(`${state.score[0]} – ${state.score[1]}`, PITCH.cx - 28, y + 23);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 20px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(state.phase === 'over' ? 'FT' : clockText(state), PITCH.cx + 42, y + 23);
  }

  function drawBanner(state) {
    if (state.phase === 'goal') {
      const progress = 1 - state.goalTimer / GOAL_PAUSE;
      const pop = progress < 0.12 ? 0.7 + progress * 3 : 1.06 - progress * 0.06;
      const team = state.goalTeam === 0 ? HOME : AWAY;
      ctx.save();
      ctx.translate(PITCH.cx, 300);
      ctx.scale(pop, pop);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 96px ${FONT}`;
      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(10,15,30,0.9)';
      ctx.strokeText('GOAL!', 0, 0);
      ctx.fillStyle = team.colour;
      ctx.fillText('GOAL!', 0, 0);
      ctx.font = `800 26px ${FONT}`;
      ctx.lineWidth = 6;
      ctx.strokeText(`${team.name} score — ${state.score[0]}–${state.score[1]}`, 0, 72);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${team.name} score — ${state.score[0]}–${state.score[1]}`, 0, 72);
      ctx.restore();
      return;
    }
    if (state.phase === 'dead' && state.banner) {
      ctx.fillStyle = PALETTE.panel;
      const w = 300;
      roundRect(ctx, PITCH.cx - w / 2, 66, w, 30, 15);
      ctx.fill();
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `800 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.banner, PITCH.cx, 82);
      return;
    }
    if (state.phase === 'play' && state.clock < 2.5) {
      ctx.fillStyle = PALETTE.panel;
      const w = 260;
      roundRect(ctx, PITCH.cx - w / 2, 66, w, 30, 15);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('KICK OFF — ROVERS', PITCH.cx, 82);
    }
  }

  function drawHints() {
    const text = 'WASD / arrows — move · SPACE — pass · X — shoot · SHIFT — sprint · P — pause · M — mute';
    ctx.font = `600 12px ${FONT}`;
    const w = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(10,15,30,0.62)';
    roundRect(ctx, 28, 690, w + 16, 20, 10);
    ctx.fill();
    ctx.fillStyle = 'rgba(248,250,252,0.78)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 36, 700);
  }

  function drawVignette() {
    const g = ctx.createRadialGradient(640, 360, 320, 640, 360, 720);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.32)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(6,10,24,0.74)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 20px ${FONT}`;
    ctx.fillText('FRIDAY NIGHT · UNDER THE LIGHTS', 640, 150);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 76px ${FONT}`;
    ctx.fillText('FLOODLIGHT DERBY', 640, 220);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(520, 262, 240, 4);
    ctx.fillStyle = '#eef1f5';
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText('Ember Rovers  vs  Kingsway United', 640, 300);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText('Five-a-side · 90 minutes · outscore United before the final whistle', 640, 332);
    const pulse = 0.65 + 0.35 * Math.sin(state.time * 4);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 24px ${FONT}`;
    ctx.fillText('PRESS SPACE OR CLICK TO KICK OFF', 640, 420);
    ctx.globalAlpha = 1;
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('Move — WASD or arrows, or click the pitch · Pass — SPACE · Shoot — X · Sprint — SHIFT (watch stamina)', 640, 470);
    ctx.fillText('Pause — P · Restart — R · Mute — M', 640, 496);
    if (best) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `700 15px ${FONT}`;
      ctx.fillText(`Best result: ${best}`, 640, 548);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6,10,24,0.66)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 64px ${FONT}`;
    ctx.fillText('PAUSED', 640, 330);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 18px ${FONT}`;
    ctx.fillText('Press P to resume · R to restart', 640, 392);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(6,10,24,0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const [home, away] = state.score;
    const result = home > away ? 'ROVERS WIN!' : home < away ? 'UNITED WIN' : 'A DRAW UNDER THE LIGHTS';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText('FULL TIME', 640, 168);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 88px ${FONT}`;
    ctx.fillText(`${home} – ${away}`, 640, 250);
    ctx.fillStyle = home > away ? HOME.colour : home < away ? AWAY.colour : '#f8fafc';
    ctx.font = `900 40px ${FONT}`;
    ctx.fillText(result, 640, 330);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText('Rovers — shots, passes and tackles all count toward the next one', 640, 376);
    const pulse = 0.65 + 0.35 * Math.sin(state.time * 4);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText('PRESS R FOR A REMATCH', 640, 440);
    ctx.globalAlpha = 1;
    if (best) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `700 15px ${FONT}`;
      ctx.fillText(`Best result: ${best}`, 640, 492);
    }
  }

  function draw(state, screen, ui) {
    drawArena(state);
    drawStands(state);
    drawBoards();
    drawPitch();
    drawGoals();
    drawTrail(state);
    drawPlayers(state);
    drawBall(state);
    drawParticles(state);
    drawScoreboard(state);
    drawBanner(state);
    if (screen === SCREEN_PLAY) drawHints();
    drawVignette();
    if (screen === SCREEN_TITLE) drawTitle(state, ui.best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state, ui.best);
  }

  return { draw };
}
