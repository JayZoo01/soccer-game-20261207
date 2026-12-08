// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and full time.
//
// ?seed=N fixes the match. ?shot=cover|start|goal|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_END, EVENT_GOAL, EVENT_KICK, EVENT_OUT, EVENT_SAVE, EVENT_TACKLE } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PASS, ACTION_PAUSE, ACTION_RESTART, ACTION_SHOOT, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) || '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best then lasts this visit.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { best: readBest() });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.whistle(false);
    announce('Kick off. Rovers against United, 90 minutes.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.whistle(true);
    const [home, away] = world.state.score;
    const result = home > away ? `Rovers ${home}–${away} United — win` : home < away ? `Rovers ${home}–${away} United — loss` : `Rovers ${home}–${away} United — draw`;
    if (!best || home > away) {
      best = result;
      saveBest(best);
    }
    announce(`Full time. Rovers ${home}, United ${away}. ${best}`);
  }

  function handleEvents(events) {
    if (events & EVENT_GOAL) {
      audio.cheer();
      audio.whistle(false);
      const [home, away] = world.state.score;
      announce(`Goal! Rovers ${home}, United ${away}.`);
    }
    if (events & EVENT_KICK) audio.kick(0.6);
    if (events & EVENT_SAVE) audio.kick(0.9);
    if (events & EVENT_TACKLE) audio.bounce();
    if (events & EVENT_OUT) audio.whistle(false);
    if (events & EVENT_END) endGame();
  }

  // Returns the frame's actions with PASS/SHOOT spent when a press started a
  // game: Space both confirms and passes, and a kick-off must not also pass.
  function handleActions(actions) {
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_OVER)) {
      startGame();
      return actions & ~(ACTION_PASS | ACTION_SHOOT);
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return actions & ~(ACTION_PASS | ACTION_SHOOT);
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    return actions;
  }

  // One frame's worth of one-shot presses, spent on the first fixed step.
  function step(actions, spendActions) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { mx: 0, my: 0, pass: false, shoot: false, sprint: false }, true);
      return;
    }
    const controlled = world.state.players[world.state.controlled];
    const move = input.move(controlled.x, controlled.y);
    const events = world.step(STEP, {
      mx: move.x,
      my: move.y,
      pass: spendActions && Boolean(actions & ACTION_PASS),
      shoot: spendActions && Boolean(actions & ACTION_SHOOT),
      sprint: input.sprinting(),
    }, false);
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const liveActions = handleActions(actions);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let first = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(liveActions, first);
        first = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, { best });
  }

  // Leaving the tab pauses a running game rather than letting it run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Floodlight Derby. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
