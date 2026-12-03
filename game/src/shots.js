// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world, steered by the dictionary's own next-word picker, so the frame is what
// a short game really looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';

const START_SECONDS = 2;
/** Words the play scene chains before its frame is taken. */
const PLAY_WORDS = 4;
/** Rounds the end scene plays through: a full ten-word win. */
const END_WORDS = 10;
const SAMPLE = STEP;

/** Type a word letter by letter and submit it, the way a player would. */
function playWord(world, word) {
  for (const letter of word) world.state.input += letter;
  return world.submit();
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / SAMPLE; index += 1) world.step(SAMPLE);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  world.start();
  const target = name === 'end' ? END_WORDS : PLAY_WORDS;
  for (let count = 0; count < target; count += 1) {
    const word = world.nextWord();
    if (word === null) break;
    playWord(world, word);
    if (world.state.phase === 'won') break;
  }
  // Let the last word's feedback banner settle on screen.
  for (let index = 0; index < 1 / SAMPLE; index += 1) world.step(SAMPLE);
  if (world.state.phase === 'won') return { screen: SCREEN_WON, best: world.state.score };
  if (world.state.phase === 'over') return { screen: SCREEN_OVER, best: world.state.score };
  // The play scene shows a round in progress: a word half-typed, the clock running.
  const next = world.nextWord();
  if (next !== null) {
    const half = next.slice(0, Math.max(1, Math.floor(next.length / 2)));
    world.state.input = half;
    world.state.timeLeft = 12.4;
  }
  return { screen: SCREEN_PLAY, best: world.state.score };
}
