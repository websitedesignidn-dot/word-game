// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Rounds in one full game: chain ten words to win. */
export const ROUNDS_TOTAL = 10;

/** Seconds allowed to find each chained word; running out costs a life. */
export const WORD_SECONDS = 20;

export const LIVES = 3;
export const HINTS_PER_GAME = 3;
export const HINT_COST = 15;

/** Scoring: a word pays its length times ten; one holding the wild letter pays double. */
export const POINTS_PER_LETTER = 10;
export const STREAK_BONUS_PER_STEP = 5;
export const MIN_WORD_LENGTH = 3;

export const PALETTE = {
  backdrop: '#141021',
  sky: '#1d1830',
  panel: '#262040',
  panelEdge: '#4a3f78',
  text: '#f4f0ff',
  muted: '#b3a9d6',
  accent: '#ffd166',
  wild: '#ff7ad9',
  good: '#5ee6a8',
  bad: '#ff6b6b',
  chain: '#7dd3fc',
  button: '#3b2f66',
  buttonEdge: '#6d5aa8',
  buttonText: '#ffffff',
  timer: '#ffd166',
  timerLow: '#ff6b6b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'wild-letter-chain.best';
