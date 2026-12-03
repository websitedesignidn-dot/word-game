// The game's rules and state, with no drawing and no browser in it: the chain of words, the
// wild letter, the clock, the score, the lives and the hints. step() advances one fixed step
// and returns what happened as bit flags, so the caller can react without the world knowing
// about screens or sound. Nothing here allocates after createWorld returns.

import {
  HINTS_PER_GAME, HINT_COST, LIVES, MIN_WORD_LENGTH, POINTS_PER_LETTER,
  ROUNDS_TOTAL, STREAK_BONUS_PER_STEP, WORD_SECONDS,
} from './config.js';
import { WORDS } from './words.js';
import { findChainWord, findWildWord, isKnownWord } from './dictionary.js';
import { pickIndex } from './random.js';

export const EVENT_SCORED = 1;
export const EVENT_TIMEOUT = 2;
export const EVENT_OVER = 4;
export const EVENT_WON = 8;

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

/** The feedback banner stays on screen this long after a word is judged. */
const FEEDBACK_SECONDS = 3;

/** A start word should end on a letter the chain can follow from. */
function followUpCount(letter) {
  let count = 0;
  for (const word of WORDS) if (word[0] === letter) count += 1;
  return count;
}

export function createWorld(random) {
  const state = {
    phase: 'title',
    score: 0,
    lives: LIVES,
    round: 1,
    streak: 0,
    hintsLeft: HINTS_PER_GAME,
    wordsChained: 0,
    startWord: '',
    requiredLetter: 'a',
    wildLetter: 'a',
    wildUsed: false,
    input: '',
    timeLeft: WORD_SECONDS,
    chain: [],
    used: new Set(),
    feedback: { kind: 'info', text: '' },
    feedbackAge: 99,
    lastGain: null,
    best: 0,
  };

  function say(kind, text) {
    state.feedback = { kind, text };
    state.feedbackAge = 0;
  }

  function drawStartWord() {
    for (let tries = 0; tries < 12; tries += 1) {
      const word = WORDS[pickIndex(random, WORDS.length)];
      if (followUpCount(word[word.length - 1]) >= 5) return word;
    }
    return WORDS[pickIndex(random, WORDS.length)];
  }

  function drawWildLetter() {
    return LETTERS[pickIndex(random, LETTERS.length)];
  }

  function beginRound() {
    state.requiredLetter = state.chain[state.chain.length - 1].slice(-1);
    state.wildLetter = drawWildLetter();
    state.wildUsed = false;
    state.input = '';
    state.timeLeft = WORD_SECONDS;
    state.lastGain = null;
  }

  function reset() {
    state.score = 0;
    state.lives = LIVES;
    state.round = 1;
    state.streak = 0;
    state.hintsLeft = HINTS_PER_GAME;
    state.wordsChained = 0;
    state.startWord = drawStartWord();
    state.chain = [state.startWord];
    state.used = new Set([state.startWord]);
    state.phase = 'title';
    state.feedback = { kind: 'info', text: '' };
    state.feedbackAge = 99;
    state.lastGain = null;
    beginRound();
  }

  /** The player starts a fresh game from the title screen. */
  function start() {
    reset();
    state.phase = 'play';
    say('info', `Round 1: chain a word from ${state.startWord.toUpperCase()}!`);
  }

  /**
   * Judge the typed word. A word counts when it is known, fresh, and starts with the
   * required letter — or, once a round, with the wild letter (the wild escape). A word
   * holding the wild letter anywhere pays double.
   */
  function submit() {
    const word = state.input.trim().toLowerCase();
    if (word.length < MIN_WORD_LENGTH) {
      say('bad', `Too short — words need ${MIN_WORD_LENGTH} letters or more.`);
      return 0;
    }
    if (!isKnownWord(word)) {
      say('bad', `${word.toUpperCase()} is not a word I know — try another.`);
      return 0;
    }
    if (state.used.has(word)) {
      say('bad', `${word.toUpperCase()} is already in the chain — find a fresh word.`);
      return 0;
    }
    const need = state.requiredLetter.toUpperCase();
    const wild = state.wildLetter.toUpperCase();
    let wildEscape = false;
    if (word[0] !== state.requiredLetter) {
      if (word[0] === state.wildLetter && !state.wildUsed) {
        wildEscape = true;
        state.wildUsed = true;
      } else {
        say('bad', `Must start with ${need} — or use the wild letter ${wild} once this round.`);
        return 0;
      }
    }
    const holdsWild = word.includes(state.wildLetter);
    let points = word.length * POINTS_PER_LETTER;
    if (holdsWild) points *= 2;
    const streakBonus = state.streak * STREAK_BONUS_PER_STEP;
    const gained = points + streakBonus;
    state.score += gained;
    state.streak += 1;
    state.wordsChained += 1;
    state.used.add(word);
    state.chain.push(word);
    state.input = '';
    state.lastGain = { word, gained, wild: holdsWild, wildEscape, streakBonus };
    if (holdsWild && wildEscape) say('good', `WILD ESCAPE! ${word.toUpperCase()} pays double: +${gained}`);
    else if (holdsWild) say('good', `WILD WORD! ${word.toUpperCase()} holds ${wild} and pays double: +${gained}`);
    else say('good', `${word.toUpperCase()} chains on! +${gained}`);
    if (state.wordsChained >= ROUNDS_TOTAL) {
      state.phase = 'won';
      return EVENT_SCORED | EVENT_WON;
    }
    state.round += 1;
    beginRound();
    return EVENT_SCORED;
  }

  /** Reveal a word the chain can take next; it costs points and one of the game's hints. */
  function hint() {
    if (state.hintsLeft <= 0) {
      say('bad', 'No hints left — trust your vocabulary!');
      return;
    }
    const word = findChainWord(state.requiredLetter, state.used, state.startWord)
      ?? findWildWord(state.wildLetter, state.used);
    if (word === null) {
      say('bad', 'No word left to hint at — try the wild letter!');
      return;
    }
    state.hintsLeft -= 1;
    state.score = Math.max(0, state.score - HINT_COST);
    say('info', `Hint (−${HINT_COST}): try ${word.toUpperCase()} — type it and press Enter.`);
  }

  /** A round ends when its clock runs out: a life goes and the chain starts over. */
  function timeOut() {
    state.lives -= 1;
    state.streak = 0;
    state.input = '';
    if (state.lives <= 0) {
      state.phase = 'over';
      say('bad', "Out of lives — the chain is broken.");
      return EVENT_TIMEOUT | EVENT_OVER;
    }
    say('bad', `Time's up! A life is lost — a fresh word starts the chain.`);
    state.startWord = drawStartWord();
    state.chain = [state.startWord];
    state.used = new Set([state.startWord]);
    state.round += 1;
    if (state.round > ROUNDS_TOTAL) {
      state.phase = 'over';
      return EVENT_TIMEOUT | EVENT_OVER;
    }
    beginRound();
    return EVENT_TIMEOUT;
  }

  /** One fixed step: the clock runs while a word is being played. */
  function step(dt) {
    state.feedbackAge += dt;
    if (state.phase !== 'play') return 0;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) return timeOut();
    return 0;
  }

  /** The autopilot's next move, for screenshots: the best word the dictionary offers. */
  function nextWord() {
    return findChainWord(state.requiredLetter, state.used, state.startWord)
      ?? findWildWord(state.wildLetter, state.used);
  }

  reset();
  return { state, reset, start, submit, hint, step, nextWord, FEEDBACK_SECONDS };
}
