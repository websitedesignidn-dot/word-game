// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, game over and won.
//
// ?seed=N fixes the word draws. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, LIVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER, EVENT_SCORED, EVENT_WON } from './world.js';
import { ACTION_CONFIRM, ACTION_HINT, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  const input = createInput(
    canvas,
    (letter) => {
      if (screen === SCREEN_PLAY && world.state.input.length < 12) world.state.input += letter;
    },
    () => {
      if (screen === SCREEN_PLAY) world.state.input = world.state.input.slice(0, -1);
    },
  );

  // Screen readers (and anyone watching the page's text) hear the screen changes and each verdict.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.start();
    screen = SCREEN_PLAY;
    announce(`Playing. Round 1: chain a word from ${world.state.startWord}. ${LIVES} lives.`);
  }

  function endGame(won) {
    screen = won ? SCREEN_WON : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(won
      ? `You win! Final score ${world.state.score}. Best ${best}.`
      : `Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function submitWord() {
    const events = world.submit();
    if (events & EVENT_WON) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
    else if (events & EVENT_SCORED) announce(world.state.feedback.text);
    else announce(world.state.feedback.text);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_HINT && screen === SCREEN_PLAY) {
      world.hint();
      announce(world.state.feedback.text);
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WON) startGame();
      else if (screen === SCREEN_PLAY) submitWord();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    } else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function handlePointer() {
    const pointer = input.takePointer();
    if (pointer === null) return;
    const id = renderer.buttonAt(renderer.toLogical(pointer));
    if (id === 'start' || id === 'again') startGame();
    else if (id === 'resume') {
      screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (id === 'submit') {
      if (screen === SCREEN_PLAY) submitWord();
    } else if (id === 'hint') {
      if (screen === SCREEN_PLAY) {
        world.hint();
        announce(world.state.feedback.text);
      }
    } else if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WON) {
      startGame();
    }
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP);
    if (events & EVENT_OVER) endGame(false);
    else if (events & EVENT_WON) endGame(true);
    else if (events) announce(world.state.feedback.text);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handlePointer();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Wild Letter Chain. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
