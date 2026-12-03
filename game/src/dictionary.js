// Word lookup over the game's own list: is a word known, and which word should a hint or
// the screenshot autopilot play next. Every answer comes from words.js, nothing else.

import { WORDS } from './words.js';

const KNOWN = new Set(WORDS);

/** Words grouped by first letter, so a chain lookup is a short scan, not a full pass. */
const BY_FIRST = new Map();
for (const word of WORDS) {
  const first = word[0];
  if (!BY_FIRST.has(first)) BY_FIRST.set(first, []);
  BY_FIRST.get(first).push(word);
}

/** How many unused words each letter can still start: a good next word leaves the chain alive. */
function followUps(letter, used) {
  const list = BY_FIRST.get(letter) ?? [];
  let count = 0;
  for (const word of list) if (!used.has(word)) count += 1;
  return count;
}

export function isKnownWord(word) {
  return KNOWN.has(word);
}

/**
 * Pick a word that starts with `letter`, is not in `used`, and (when `wild` is given) is
 * not required to hold the wild letter. Prefers words whose last letter still has many
 * follow-ups, so the chain does not paint itself into a corner; returns null when none
 * is left. `avoid` skips one word (the round's start word, when it would repeat).
 */
export function findChainWord(letter, used, avoid) {
  const list = BY_FIRST.get(letter) ?? [];
  let best = null;
  let bestScore = -1;
  for (const word of list) {
    if (word === avoid || used.has(word)) continue;
    const score = followUps(word[word.length - 1], used);
    if (score > bestScore) {
      bestScore = score;
      best = word;
    }
  }
  return best;
}

/** Any unused word at all, for the wild escape: the wild letter rescues a stuck chain. */
export function findWildWord(wild, used) {
  const list = BY_FIRST.get(wild) ?? [];
  for (const word of list) if (!used.has(word)) return word;
  return null;
}
